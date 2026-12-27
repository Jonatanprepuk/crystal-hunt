import { useEffect, useRef, useState } from 'react'
import { CodeEditor } from '../editor/CodeEditor'
import { Board, GemIcon, Icon, Robot, RobotLogo, Rock, Bolt } from './Art'
import { Help } from './Guide'
import { firstVisit, Welcome } from './Welcome'
import { TabBar, panelProps } from './TabBar'
import { OutputPanel } from './OutputPanel'
import { Arena, bots } from './runtime'
import { parseReplay, type Frame, type Replay } from './replay'
import './hunt.css'

const starter = `def make_move(game):
    # Hitta närmaste kristall
    target = game.nearest_crystal()

    # Ta ett steg mot den
    return game.move_towards(target)
`
const workspaceTabs = ['Kod', 'Guide', 'Funktioner'] as const
const outputTabs = ['Konsol', 'Resultat'] as const
type OutputTab = typeof outputTabs[number]
const key = 'csa:crystal-hunt:code'
function readDraft(storageKey: string, fallback: string) {
  try { return localStorage.getItem(storageKey) ?? fallback } catch { return fallback }
}
function download(name: string, text: string) {
  const link = document.createElement('a')
  link.download = name
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
function statistics(matches: Replay[]) {
  const count = matches.length
  const won = matches.filter(m => m.winner === 0).length
  const lost = matches.filter(m => m.winner === 1).length
  const avg = (i: number) => matches.reduce((sum, m) => sum + m.scores[i], 0) / count
  const frames = matches.flatMap(m => m.frames)
  return {
    title: `${count} ${count === 1 ? 'match' : 'matcher'} mot ${matches[0].names[1]} · seed ${matches[0].seed}`,
    data: {
      'Vinstprocent': Math.round(won * 100 / count) + '%', 'Snittpoäng': avg(0).toFixed(2),
      'Snittskillnad': (avg(0) - avg(1)).toFixed(2), 'Vinster': won,
      'Oavgjorda': count - won - lost, 'Förluster': lost,
      'Krockar': frames.filter(f => f.collision).length,
      'Ogiltiga drag': frames.filter(f => f.invalid?.[0]).length
    }
  }
}

function revealOnMobile(target: HTMLElement | null) {
  if (window.matchMedia('(max-width: 900px)').matches) {
    // Wait until React has committed the new result and its height.
    requestAnimationFrame(() => target?.scrollIntoView({ block: 'nearest' }))
  }
}

export default function CrystalHunt() {
  const panel = useRef<HTMLDivElement>(null)
  const results = useRef<HTMLDivElement>(null)
  const game = useRef<HTMLElement>(null)
  const arena = useRef<Arena>()
  const [code, setCode] = useState(() => readDraft(key, starter))
  const [name, setName] = useState(() => readDraft(key + ':name', 'MinRobot'))
  const [rival, setRival] = useState('RandomBot')
  const [custom, setCustom] = useState<{name: string; code: string}>()
  const [seed, setSeed] = useState('9')
  const [preview, setPreview] = useState<Frame>()
  const [trial, setTrial] = useState<Replay>()
  const [spectator, setSpectator] = useState(false)
  const [imported, setImported] = useState<Replay>()
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [workspace, setWorkspace] = useState<typeof workspaceTabs[number]>('Kod')
  const [welcome, setWelcome] = useState(firstVisit)
  const [output, setOutput] = useState<OutputTab>('Konsol')
  const [collapsed, setCollapsed] = useState(false)
  const [runError, setRunError] = useState('')
  const [count, setCount] = useState(10)
  const [history, setHistory] = useState<ReturnType<typeof statistics>[]>([])
  const [fileType, setFileType] = useState<'robot' | 'rival' | 'replay'>('robot')
  const input = useRef<HTMLInputElement>(null)
  const runId = useRef(0)
  const valid = /^\d{1,9}$/.test(seed)
  const robot = name.trim().replace(/\.py$/i, '').replace(/[^\p{L}\p{N}_-]/gu, '_') || 'MinRobot'
  const opponent = rival === 'custom' ? custom!.name : rival
  const replay = spectator && imported ? imported : trial
  const names = replay?.names ?? [robot, opponent]
  const frame = replay ? replay.frames[index-1] ?? replay.initial : preview
  const finished = !!replay && index === replay.frames.length
  const disabled = !!busy || !valid || !preview
  useEffect(() => {
    const title = document.title
    document.title = 'Crystal Hunt · CSA:s programmeringstävling'
    const instance = new Arena()
    arena.current = instance
    return () => { runId.current++; instance.close(); document.title = title }
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(key, code)
      localStorage.setItem(key + ':name', name)
    } catch { /* Optional draft. */ }
  }, [code, name])
  useEffect(() => {
    let active = true
    if (!valid) return
    const timeout = setTimeout(() => {
      arena.current!.preview(Number(seed)).then(state => {
        if (active) setPreview(state)
      }).catch(e => { if (active) setError(e.message) })
    }, 140)
    return () => { active = false; clearTimeout(timeout) }
  }, [seed, valid])
  useEffect(() => {
    if (!playing || !replay) return
    if (finished) { setPlaying(false); return }
    const timer = setTimeout(() => setIndex(i => i + 1), 480 / speed)
    return () => clearTimeout(timer)
  }, [index, playing, speed, replay, finished])

  function showOutput(tab: OutputTab) {
    setOutput(tab)
    setCollapsed(false)
  }

  function clearMatch() {
    setIndex(0); setPlaying(false); setTrial(undefined); setError(''); setRunError('')
  }

  function changeSeed(value: string) {
    if (value === seed) return
    setPreview(undefined)
    setSeed(value)
    clearMatch()
  }

  async function run(total = 1, startAt = 0) {
    const current = ++runId.current
    clearMatch()
    const instance = arena.current!
    const matches: Replay[] = []
    const sources = [code, rival === 'custom' ? custom!.code : bots[rival]]
    setBusy('Startar robotar…')
    try {
      await instance.prepare()
      for (let i = 0; i < total; i++) {
        if (runId.current !== current) return
        setBusy(total > 1 ? `Match ${i+1} av ${total}` : 'Beräknar match…')
        matches.push(await instance.play(Number(seed) + i, [robot, opponent], sources))
      }
      if (runId.current !== current) return
      setHistory(h => [statistics(matches), ...h.slice(0, 4)])
      setTrial(matches[0])
      if (results.current) results.current.scrollTop = 0
      setIndex(startAt)
      setPlaying(total === 1 && startAt === 0)
      revealOnMobile(total > 1 ? panel.current : game.current)
      if (total > 1) showOutput('Resultat')
      else if (matches[0].log?.length || matches[0].frames.some(f => f.invalid?.[0])) showOutput('Konsol')
    } catch (e) {
      if (runId.current === current) {
        setRunError((e as Error).message)
        showOutput('Konsol')
        revealOnMobile(panel.current)
      }
    } finally {
      if (runId.current === current) { instance.stop(); setBusy('') }
    }
  }

  function pick(type: typeof fileType) {
    setFileType(type)
    input.current!.accept = type === 'replay' ? '.json' : '.py'
    input.current!.click()
  }

  async function load(file: File) {
    try {
      const isReplay = fileType === 'replay'
      if (file.size > (isReplay ? 12000000 : 65536)) throw Error('Filen är för stor.')
      if (!file.name.toLowerCase().endsWith(isReplay ? '.json' : '.py')) throw Error('Fel filtyp.')
      const text = await file.text()
      const base = file.name.slice(0, -3)
      if (isReplay) {
        const match = parseReplay(text)
        setIndex(0); setPlaying(false); setImported(match); setSpectator(true); setError('')
      } else if (fileType === 'robot') {
        if (code !== starter && !confirm('Ersätta din kod med filens innehåll?')) return
        clearMatch(); setCode(text); setName(base.slice(0, 40))
      } else {
        clearMatch(); setCustom({ code: text, name: base }); setRival('custom')
      }
    } catch (e) { setError(e instanceof SyntaxError ? 'Kunde inte läsa JSON-filen.' : (e as Error).message) }
  }

  const seek = (turn: number) => {
    setPlaying(false)
    if (!replay) void run(1, turn)
    else setIndex(turn)
  }
  const actionDisabled = !!busy || (!replay && (disabled || spectator))
  const messages = [...(replay?.log ?? []), ...(replay?.frames ?? []).filter(f => f.invalid?.[0])
    .map(f => `[${f.turn}] Ogiltigt drag. Kontrollera riktningen och att vägen är fri för varje steg.`)]
  return <main className={`hunt${spectator ? ' watching' : ''}`}>
    {welcome && <Welcome onDismiss={tab => {
      setWelcome(false)
      if (tab) {
        setWorkspace(tab)
        document.getElementById('tab-' + tab)?.focus()
      }
    }}/>}
    <input hidden ref={input} type="file" onChange={e => {
      const file = e.target.files?.[0]; e.target.value = ''; if (file) void load(file)
    }}/>
    <header className="ch-header">
      <h1><RobotLogo/>Crystal <span>Hunt</span></h1>
      <nav>
        <button disabled={!!busy} className="plain" title={spectator ? 'Till editorn' : 'Åskådarläge'} aria-label={spectator ? 'Till editorn' : 'Åskådarläge'} onClick={() => {
          setPlaying(false); setIndex(0); setImported(undefined); setSpectator(!spectator); setError('')
        }}><Icon name={spectator ? 'code' : 'eye'}/><span>{spectator ? 'Till editorn' : 'Åskådarläge'}</span></button>
        {spectator ? <button onClick={() => pick('replay')}><Icon name="upload"/>Öppna repris</button> :
          <button aria-label="Ladda ner min robot" onClick={() => download(robot + '.py', code)}><Icon name="download"/><span>Ladda ner<span> min robot</span></span></button>}
      </nav>
    </header>
    {error && <div role="alert">{error}<button className="plain" aria-label="Stäng" onClick={() => setError('')}><Icon name="close"/></button></div>}
    <div className="ch-layout">
      {!spectator && <section className="ch-work" aria-label="Arbetsyta">
        <TabBar tabs={workspaceTabs} label="Kod och hjälp" selected={workspace} onSelect={setWorkspace}/>
        <div className="ch-code" {...panelProps('Kod', workspace)}>
          <div className="ch-file">
            <Icon name="code"/>
            <label><input title="Ändra robotens namn" aria-label="Robotnamn" value={name} maxLength={40} style={{width: Math.min(20, Math.max(4, name.length))+'ch'}} disabled={!!busy}
              onChange={e => { setName(e.target.value); clearMatch() }}/>.py<Icon name="edit"/></label>
            <button className="plain" disabled={!!busy} onClick={() => pick('robot')}><Icon name="upload"/>Importera</button>
            <button className="plain" disabled={!!busy} title="Återställ startkod" aria-label="Återställ startkod" onClick={() => {
              if (confirm('Ersätt din kod med startkoden?')) { setCode(starter); clearMatch() }
            }}><Icon name="restart"/></button>
          </div>
          <CodeEditor value={code} onChange={value => {
            if (value !== code) { setCode(value); clearMatch() }
          }} readOnly={!!busy}/>
        </div>
        {(['Guide', 'Funktioner'] as const).map(name =>
          <div key={name} className="ch-copy ch-docs" {...panelProps(name, workspace)}>
            <Help api={name === 'Funktioner'} onWelcome={() => setWelcome(true)}/>
          </div>
        )}
        <div className="ch-test">
          {busy ? <><button onClick={() => { runId.current++; arena.current!.stop(); setBusy('') }}><Icon name="close"/>Avbryt</button><span role="status">{busy}</span></> :
            <><button className="primary" disabled={disabled} onClick={() => void run()}><Icon name="play"/>Testa robot</button>
            <div className="ch-batch">
              <button disabled={disabled} onClick={() => void run(count)}><Icon name="chart"/>Testa flera</button>
              <select aria-label="Antal testmatcher" value={count} onChange={e => setCount(Number(e.target.value))}>{[10,25,50].map(n => <option key={n} value={n}>{n} matcher</option>)}</select>
            </div></>}
        </div>
        <OutputPanel panelRef={panel} collapsed={collapsed}>
          <div className="ch-output-header">
            <TabBar tabs={outputTabs} label="Testkörning" selected={output} onSelect={showOutput}/>
            <button className="plain ch-toggle" aria-expanded={!collapsed} aria-controls="output-content"
              aria-label={collapsed ? 'Visa panelen' : 'Minimera panelen'}
              title={collapsed ? 'Visa panelen' : 'Minimera panelen'} onClick={() => setCollapsed(!collapsed)}>
              <Icon name="chevron"/>
            </button>
          </div>
          <div id="output-content" hidden={collapsed}>
            <div className="ch-copy ch-console" {...panelProps('Konsol', output)}>
              {runError ? <pre role="alert">{runError}</pre> :
                messages.length ? <pre>{messages.join('\n')}</pre> :
                <p>{busy || <>Skriv <code>print(game.turn)</code> i din funktion för att visa rundans nummer här.</>}</p>}
            </div>
            <div ref={results} className="ch-copy ch-results" {...panelProps('Resultat', output)}>
              {history.length ? history.map(({title, data}, i) => <article key={i}>
                <header>
                  <h3>{title}</h3>
                  {i === 0 && replay && <button className="plain save-replay" onClick={() => {
                    const { log, ...match } = replay
                    download('Crystal-Hunt-'+match.seed+'.json', JSON.stringify(match))
                  }}><Icon name="download"/>Spara visad repris</button>}
                </header>
                <dl>{Object.entries(data).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
              </article>) : <p>Klicka på <strong>Testa robot</strong> för att se matchens statistik här. Med <strong>Testa flera</strong> kan du jämföra strategier över flera banor.</p>}
            </div>
          </div>
        </OutputPanel>
      </section>}
      <section className="ch-arena" aria-label="Spelplan och uppspelning" ref={game}>
        {!spectator && <div className="ch-settings">
          <label>Motståndare<select value={rival} disabled={!!busy} onChange={e => {
            if (e.target.value === 'import') return pick('rival')
            setRival(e.target.value); clearMatch()
          }}>
            {Object.keys(bots).map(bot => <option key={bot}>{bot}</option>)}
            {custom && <option value="custom">{custom.name}</option>}
            <option value="import">Importera .py…</option>
          </select></label>
          <label title="Samma seed ger samma spelplan">Seed<input aria-invalid={!valid} title="Ange 0–999999999" disabled={!!busy} inputMode="numeric" maxLength={9} value={seed} onChange={e => changeSeed(e.target.value)}/></label>
          <button disabled={!!busy} title="Ny spelplan" aria-label="Ny spelplan" onClick={() => changeSeed(String(Math.floor(Math.random()*1000000)))}><Icon name="dice"/></button>
        </div>}
        {spectator && !replay ? <div className="ch-empty"><RobotLogo/><h2>Visa en match</h2><p>Välj en JSON-fil från tävlingen för att spela upp matchen.</p><button className="primary" onClick={() => pick('replay')}>Välj repris</button></div> :
        <>
          <div className="ch-score" role="group" aria-label="Poäng">
            {[0, 1].map(i => <div key={i} className={i ? 'red' : 'blue'}>
              <Robot side={i}/>
              <strong title={names[i]}>{names[i]}</strong>
              {!!frame?.powerup_turns?.[i] && <small className="ch-boost" title="Rundor med dubbelsteg kvar"
                aria-label={`Dubbelsteg i ${frame.powerup_turns[i]} rundor`}><Bolt/>{frame.powerup_turns[i]}</small>}
              <b>{frame?.scores[i] ?? 0}</b></div>)}
            <span>Runda <b>{index} <em>/ {frame?.rounds ?? 50}</em></b></span>
          </div>
          <div className="ch-stage">
            {frame ? <Board frame={frame} speed={speed} previous={index > 0 ? replay?.frames[index-2] ?? replay?.initial : undefined}/> : <p role="status">{!valid ? 'Ange ett seed med 1–9 siffror.' : error || 'Laddar Python…'}</p>}
          </div>
          <div className="ch-legend" aria-live="polite">
            {finished ? <strong><Icon name="cup"/>{replay.winner === null ? 'Oavgjort!' : names[replay.winner] + ' vann!'}</strong> :
              frame?.collision ? (frame.via ? 'Krock på andra steget!' : 'Krock! Båda står kvar.') :
              <><span><GemIcon/>1 poäng</span><span><GemIcon gold/>3 poäng</span><span><Rock/>Hinder</span>
                {replay?.version !== 1 && <span title="Upp till två steg per runda i fyra rundor"><Bolt/>Dubbelsteg</span>}</>}
          </div>
          <div className="ch-controls">
            <button title="Börja om" aria-label="Börja om" disabled={!replay || !!busy} onClick={() => seek(0)}><Icon name="restart"/></button>
            <button className="ch-play" title={playing ? 'Pausa' : 'Spela'} disabled={actionDisabled} aria-label={playing ? 'Pausa' : 'Spela'} onClick={() => {
              if (!replay) return void run()
              if (finished) setIndex(0)
              setPlaying(!playing)
            }}><Icon name={playing ? 'pause' : 'play'}/></button>
            <button disabled={actionDisabled || finished} title="Nästa runda" aria-label="Nästa runda" onClick={() => seek(index+1)}><Icon name="step"/></button>
            <button disabled={actionDisabled || finished} title="Till slutet" aria-label="Till slutet" onClick={() => seek(frame?.rounds ?? 50)}><Icon name="end"/></button>
            <input type="range" min="0" max={frame?.rounds ?? 50} value={index} aria-label="Runda" style={{ backgroundSize: (100 * index / (frame?.rounds ?? 50)) + '% 4px, 100% 4px' }} disabled={!replay} onChange={e => seek(Number(e.target.value))}/>
            <select aria-label="Hastighet" value={speed} onChange={e => setSpeed(Number(e.target.value))}>{[0.5,1,2,4,8].map(n => <option key={n} value={n}>{n}×</option>)}</select>
          </div>
        </>}
      </section>
    </div>
  </main>
}
