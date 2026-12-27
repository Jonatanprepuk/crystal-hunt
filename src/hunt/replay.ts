export type Point = [number, number]
export type Gem = [number, number, number]
export interface Frame {
  size: number
  turn: number
  rounds: number
  positions: Point[]
  scores: number[]
  obstacles: Point[]
  crystals: Gem[]
  collected?: Gem[]
  spawned?: Gem[]
  collision?: boolean
  invalid?: boolean[]
  actions?: (string | [string, string])[]
  powerups?: Point[]
  powerup_turns?: [number, number]
  via?: Point[]
}
export interface Replay {
  version: number
  seed: number
  initial: Frame
  frames: Frame[]
  winner: number | null
  scores: number[]
  names: string[]
  log?: string[]
}

export function parseReplay(raw: string): Replay {
  const r = JSON.parse(raw)
  const size = r?.initial?.size
  const rounds = r?.initial?.rounds
  const pair = (v: unknown) => Array.isArray(v) && v.length === 2
  const point = (p: number[]) => Array.isArray(p) && (p.length === 2 || p.length === 3) &&
    p.slice(0, 2).every(n => Number.isInteger(n) && n >= 0 && n < size)
  const gems = (a: Gem[]) => Array.isArray(a) && a.length <= size ** 2 &&
    a.every(g => point(g) && g.length === 3 && [1, 3].includes(g[2]))
  const cell = (p: Point) => point(p) && p.length === 2
  const boost = (f: Frame) =>
    (f.via === undefined || (pair(f.via) && f.via.every(cell))) &&
    (r.version === 1 ? f.powerups === undefined && f.powerup_turns === undefined && f.via === undefined :
      Array.isArray(f.powerups) && f.powerups.length <= size ** 2 && f.powerups.every(cell) &&
      pair(f.powerup_turns) && f.powerup_turns!.every(v => Number.isInteger(v) && v >= 0 && v <= 4))
  const scores = (v: number[]) => pair(v) && v.every(n => Number.isInteger(n) && n >= 0 && n <= rounds * (r.version === 2 ? 6 : 3))
  if (![1, 2].includes(r?.version) || !Number.isSafeInteger(r.seed) || !Number.isInteger(size) || size < 6 || size > 30 ||
      !Number.isInteger(rounds) || rounds < 1 || rounds > 500 || !pair(r.names) ||
      !r.names.every((n: unknown) => typeof n === 'string' && n.length <= 255) ||
      !Array.isArray(r.frames) || r.frames.length !== rounds || !scores(r.scores) ||
      ![r.initial, ...r.frames].every((f: Frame, turn) => f && f.size === size && f.rounds === rounds &&
        f.turn === turn && pair(f.positions) && f.positions.every(cell) && scores(f.scores) && boost(f) &&
        Array.isArray(f.obstacles) && f.obstacles.length <= size ** 2 && f.obstacles.every(p => point(p) && p.length === 2) &&
        gems(f.crystals) && (!turn || (gems(f.collected!) && gems(f.spawned!))))) {
    throw Error('Ogiltig repris. Välj en JSON-fil från Crystal Hunt.')
  }
  const last = r.frames[rounds - 1].scores
  if (last[0] !== r.scores[0] || last[1] !== r.scores[1] ||
      r.winner !== (last[0] === last[1] ? null : Number(last[1] > last[0]))) {
    throw Error('Slutresultatet stämmer inte med reprisen.')
  }
  delete r.log
  return r
}
