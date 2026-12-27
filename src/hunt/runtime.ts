// Vite can inject module imports into fetched JS in dev. Keep both classic worker scripts raw.
import loader from 'pyodide/pyodide.js?raw'
import assembly from 'pyodide/pyodide.asm.js?raw'
import wasm from 'pyodide/pyodide.asm.wasm?url'
import lock from 'pyodide/pyodide-lock.json?url'
import stdlib from 'pyodide/python_stdlib.zip?url'
import sandbox from './sandbox.html?raw'
import worker from './worker.js?raw'
import api from '../../api.py?raw'
import engine from '../../engine.py?raw'
import bridge from '../../browser.py?raw'
import player from '../../player.py?raw'
import type { Frame, Replay } from './replay'

import StraightBot from '../../bots/StraightBot.py?raw'
import RandomBot from '../../bots/RandomBot.py?raw'
import GreedyBot from '../../bots/GreedyBot.py?raw'

export const bots: Record<string, string> = { StraightBot, RandomBot, GreedyBot }

async function assets() {
  const [binary, packages, zip] = await Promise.all([wasm, lock, stdlib].map(async url => {
    const response = await fetch(url)
    if (!response.ok) throw Error('Kunde inte läsa Pythonfilerna. Ladda om sidan.')
    return response.blob()
  }))
  return {
    source: [loader, '\n;', assembly, '\n;', worker],
    assets: { 'pyodide.asm.wasm': binary, 'pyodide-lock.json': packages, 'python_stdlib.zip': zip }
  }
}

type Assets = Awaited<ReturnType<typeof assets>>
type Start = { state: Frame; seeds: string[] }
type Decision = { action: unknown; output: string }
const isDirection = (value: unknown) =>
  typeof value === 'string' && ['up', 'right', 'down', 'left', 'stay'].includes(value)

class Runtime {
  frame = document.createElement('iframe')
  channel = new MessageChannel()
  reject?: (error: Error) => void

  async init(bundle: Assets, trusted: boolean) {
    const config = trusted
      ? { files: { 'api.py': api, 'engine.py': engine }, main: bridge }
      : { files: { 'api.py': api, 'player.py': player }, main: 'import json, player\nhandle = player.Player().request' }
    this.frame.sandbox.add('allow-scripts')
    this.frame.hidden = true
    this.frame.srcdoc = sandbox
    this.frame.onload = () => {
      this.frame.contentWindow?.postMessage({ source: bundle.source, config: { ...config, assets: bundle.assets } }, '*', [this.channel.port2])
    }
    document.body.append(this.frame)
    await this.call(undefined, 30000)
  }

  // Serialize quick consecutive seed changes so that each reply has a listener.
  private pending: Promise<unknown> = Promise.resolve()

  call<T>(data?: unknown, timeout = 1500): Promise<T> {
    const next = this.pending.then(() => this.request<T>(data, timeout))
    this.pending = next.catch(() => {})
    return next
  }

  private request<T>(data: unknown, timeout: number): Promise<T> {
    const port = this.channel.port1
    return new Promise<T>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        this.close(new Error('Tiden tog slut. Kontrollera att dina loopar avslutas.'))
      }, timeout)
      this.reject = error => { clearTimeout(timer); reject(error) }
      port.onmessage = event => {
        clearTimeout(timer)
        this.reject = undefined
        try {
          if (typeof event.data !== 'string' || event.data.length > 200000) throw Error()
          const value = JSON.parse(event.data)
          if (value.error) reject(Error(String(value.error).slice(0, 500)))
          else resolve(value)
        } catch { reject(Error('Ogiltigt svar från Python.')) }
      }
      if (data !== undefined) port.postMessage(JSON.stringify(data))
    })
  }

  close(error = new Error('Avbruten')) {
    this.reject?.(error)
    this.channel.port1.postMessage(null)
    this.channel.port1.close()
    this.frame.remove()
  }
}

export class Arena {
  private engine = new Runtime()
  private players: Runtime[] = []
  private closed = false
  private bundle = assets()
  private previewId = 0
  ready = this.bundle.then(bundle => {
    if (!this.closed) return this.engine.init(bundle, true)
  })

  async preview(seed: number) {
    const id = ++this.previewId
    await this.ready
    if (this.closed || id !== this.previewId) return
    return (await this.engine.call<Start>({ seed, names: ['', ''] })).state
  }

  async prepare() {
    this.stop()
    const bundle = await this.bundle
    if (this.closed) throw Error('Avbruten')
    this.players = [new Runtime(), new Runtime()]
    await Promise.all(this.players.map(p => p.init(bundle, false)))
  }

  async play(seed: number, names: string[], code: string[]): Promise<Replay> {
    let { state, seeds } = await this.engine.call<Start>({ seed, names })
    const log: string[] = []
    const decide = async (seat: number, input: unknown) => {
      try {
        const answer = await this.players[seat].call<Decision>(input)
        if (!seat && typeof answer.output === 'string' && answer.output.trim()) {
          log.push(`[${state.turn + 1}] ${answer.output.trimEnd().slice(0, 512)}`)
        }
        const { action } = answer
        if (Array.isArray(action)) return action.length === 2 && action.every(isDirection) ? action : null
        return isDirection(action) ? action : null
      } catch (error) {
        const detail = (error as Error).message
        const tip = detail.includes('IndentationError') ? 'Kontrollera indragen i koden.'
          : detail.includes('SyntaxError') ? 'Kontrollera kolon, citattecken och parenteser.'
          : detail.includes('NameError') ? 'Kontrollera stavningen och att variabeln har fått ett värde.'
          : detail.includes('AttributeError') ? 'Kontrollera namnet på funktionen och om målet är None.'
          : ''
        throw Error([names[seat], tip, detail].filter(Boolean).join(' · '))
      }
    }
    await Promise.all(code.map((source, seat) => decide(seat, { code: source, seat, seed: seeds[seat] })))
    while (!this.closed && this.players.length) {
      const actions = await Promise.all([decide(0, state), decide(1, state)])
      const result = await this.engine.call<{ state: Frame; replay?: Replay }>({ actions })
      if (result.replay) return { ...result.replay, log }
      state = result.state
    }
    throw Error('Avbruten')
  }

  stop() {
    this.players.forEach(p => p.close())
    this.players = []
  }

  close() {
    this.closed = true
    this.stop()
    this.engine.close()
  }
}
