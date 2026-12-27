import { useLayoutEffect, useRef } from 'react'
import type { Frame, Point } from './replay'

const paths = {
  edit: 'M15 5l4 4M4 20l5-1L21 7a2.8 2.8 0 0 0-4-4L5 15z',
  eye: 'M2 12Q12 -4 22 12Q12 28 2 12ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
  chevron: 'M6 9l6 6 6-6',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  upload: 'M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5',
  restart: 'M3 11a9 9 0 1 1 2 7M3 4v7h7',
  play: 'M6 4v16l13-8Z',
  pause: 'M6 5h4v14H6zm8 0h4v14h-4z',
  step: 'M5 5v14l11-7zM19 5v14',
  end: 'M3 6v12l8-6zM12 6v12l8-6zM22 6v12',
  chart: 'M4 20V10h3v10zm7 0V4h3v16zm7 0v-7h3v7z',
  braces: 'M9 3H7a2 2 0 0 0-2 2v4a3 3 0 0 1-3 3 3 3 0 0 1 3 3v4a2 2 0 0 0 2 2h2m6-18h2a2 2 0 0 1 2 2v4a3 3 0 0 0 3 3 3 3 0 0 0-3 3v4a2 2 0 0 1-2 2h-2',
  code: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  terminal: 'm4 6 6 6-6 6m8 0h8',
  dice: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2zM7 7h.5m9 0h.5M7 17h.5m9 0h.5m-5-5h.5',
  cup: 'M6 4h12v5a6 6 0 0 1-12 0zM6 6H2q0 6 5 6m11-6h4q0 6-5 6m-5 3v5m-5 0h10',
  close: 'M5 5l14 14M19 5 5 19',
}
export function Icon({ name }: { name: keyof typeof paths }) {
  const filled = ['play', 'pause', 'step', 'end'].includes(name)
  return <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>
}


// Sprites share a 24-unit grid so the scoreboard matches the playing pieces.
export function GemIcon({ gold = false }: { gold?: boolean }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className={gold ? 'gold' : 'emerald'}>
    {gold ? <>
      <path d="M5 5h14v2h2v2h2v4h-2v2h-2v2h-2v2h-2v2h-2v2h-2v-2H9v-2H7v-2H5v-2H3v-2H1V9h2V7h2z" fill="#ffae25"/>
      <path d="M5 5h14v2h2v2h2v2H1V9h2V7h2z" fill="#ffec89"/>
      <path d="M1 11h6l5 12L3 13H1zm15 0h7l-2 2-9 10z" fill="#ef7614"/>
      <path d="M7 11h10l-5 12z" fill="#ffda3c"/>
      <path d="M7 11l5-6 5 6z" fill="#fffad7"/><path d="M5 5h7l-5 6zM17 11l2-6 4 6z" fill="#ffb037"/>
      <path d="M18 0h2v3h3v2h-3v3h-2V5h-3V3h3z" fill="white"/>
    </> : <>
      <path d="M11 1h2v2h2v2h2v2h2v3h2v4h-2v3h-2v2h-2v2h-2v2h-2v-2H9v-2H7v-2H5v-3H3v-4h2V7h2V5h2V3h2z" fill="#29f0bd"/>
      <path d="M3 12v-2h2V7h2V5h2V3h2V1h2L9 12z" fill="#a5ffdd"/>
      <path d="M13 1v2h2v2h2v2h2v3h2v2h-6z" fill="#08c8a9"/>
      <path d="M3 12h6l3 11h-1v-2H9v-2H7v-2H5v-3H3z" fill="#00b893"/>
      <path d="M15 12h6v2h-2v3h-2v2h-2v2h-2v2h-1z" fill="#008a83"/>
      <path d="M9 12l4-11 2 11z" fill="#63ffda"/><path d="M7 7h3v3H7zm3-3h2v3h-2z" fill="white"/>
    </>}
  </svg>
}

export function Robot({ side }: { side: number }) {
  return <svg className={side ? 'red' : 'blue'} viewBox="0 0 24 24" aria-hidden="true">
    <g fill="#060d1b">
      <path d="M3 22h18v2H3z" opacity=".65"/>
      <path d="M4 4h16v2h2v3h2v7h-3v5h-2v2h-6v-2h-2v2H5v-2H3v-5H0V9h2V6h2z"/>
    </g>
    <g fill="currentColor">
      {side ? <path d="M3 1h2v2h3v3H3zm18 0h-2v2h-3v3h5z"/> :
        <path d="M10 0h4v3h-1v3h-2V3h-1z"/>}
      <path d="M5 5h14v2h2v7h-2v2H5v-2H3V7h2zM1 10h2v5H1zm20 0h2v5h-2zM4 17h3v3H4zm13 0h3v3h-3zM8 17h8v3H8zm-2 3h4v2H6zm8 0h4v2h-4z"/>
    </g>
    <path d="M5 5h14v1H5v2H4V6h1zM4 17h3v1H4zm13 0h3v1h-3z" fill="#fff" opacity=".8"/>
    <path d="M20 7h1v7h-2v2H5v-1h13v-2h2zm-6 14h4v1h-4zm-8 0h4v1H6z" fill="#071029" opacity=".4"/>
    <path d="M6 8h12v1h1v4h-1v1H6v-1H5V9h1z" fill="#091127"/>
    <path d={side ? 'M7 9h2v1h1v3H8v-2H7zm10 0h-2v1h-1v3h2v-2h1z' : 'M8 10h2v3H8zm6 0h2v3h-2z'} fill={side ? '#ffbba8' : '#89fbff'}/>
    <path d="M10 17h4v1h-4z" fill="#eaffff"/>
  </svg>
}

export function Rock() {
  return <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 2h16v2h2v16h-2v2H4v-2H2V4h2z" fill="#27344b" stroke="#0a1120" strokeWidth="1.5"/>
    <path d="M4 2h16v2h2v12h-2v2H4v-2H2V4h2z" fill="#506380"/>
    <path d="M4 2h16v2H5v2H4v8H2V4h2z" fill="#8da0ba"/>
    <path d="M20 4h2v12h-2v2H4v-2h14v-2h2z" fill="#394962"/>
    <path d="M6 5h5v1H8v2H6z" fill="#7084a2"/>
    <path d="M13 11h3V9h2v4h-3v1h-2z" fill="#404f6c"/>
  </svg>
}

// Two mirrored helmets share the same silhouette as the robots on the board.
function Helmet({ red = false }: { red?: boolean }) {
  return <g transform={red ? 'translate(42 0) scale(-1 1)' : undefined}>
    <g fill={red ? '#ff657e' : '#52adff'}>
      {red ? <path d="M3 1h2v2h3v4H3zm17 0h-2v2h-3v4h5z"/> :
        <path d="M7 0h4v4h-1v3H8V4H7z"/>}
      <path d="M5 5h13v2h2v2h1v9h-2v2H5v-2H3v-2H0v-6h3V7h2z"/>
    </g>
    <path fill={red ? '#ffe0cb' : '#d6f6ff'} d="M5 5h13v1H5zM3 7h2v2H3zM0 10h2v1H0z"/>
    <path fill={red ? '#c33159' : '#2966ce'} d="M0 14h3v-4h1v6h1v2h14v2H5v-2H3v-2H0z"/>
    <path fill="#081126" d="M7 8h11v1h1v7h-1v1H7v-1H6V9h1z"/>
    {red
      ? <path fill="#ffc2a8" d="M8 10h2v1h1v4H9v-3H8zm9 0h-2v1h-1v4h2v-3h1z"/>
      : <path fill="#99ffff" d="M9 10h2v5H9zm6 0h2v5h-2z"/>}
  </g>
}

export function RobotLogo() {
  return <svg className="ch-logo" viewBox="0 0 42 28" aria-hidden="true">
    <Helmet/>
    <Helmet red/>
    <path fill="#090d15" d="M20 8h2v8h2v2h2v5h-2v2h-2v3h-2v-3h-2v-2h-2v-5h2v-2h2z"/>
    <path fill="#43f4be" d="M21 15l5 6-5 7-5-7z"/>
    <path fill="#cefff4" d="M21 15l-1 6h-4z"/>
    <path fill="#10ae98" d="M16 21h10l-5 7z"/>
    <path fill="#73ffdb" d="M20 21h3l-2 7z"/>
  </svg>
}

export function Landscape() {
  return <div className="ch-scenery" aria-hidden="true">
    <svg viewBox="0 0 200 104" preserveAspectRatio="none">
      <path fill="#18454e" d="M0 104V90h30V80h12V62h7V50h9V38h8v11h6v16h8v10h25V57h12V42h8V30h6V18h7v15h5v20h13v12h5V44h9V33h8V22h8v10h7v12h7v60z"/>
      <path fill="#122d3a" d="M0 104V96h26V85h16V69h15v11h13v7h68V70h13v-9h9v12h15V61h9V50h16v54z"/>
      <path fill="#0c1d2b" d="M0 104V99h34v-6h24v-7h23v-6h56v4h12v8h14v-5h19v-8h18v25z"/>
      <path fill="#237e75" d="M34 93h24v-7h23v-6h56v4h12v3h-16v-4H86v6H61v7H34zm130-6h18v-8h18v3h-15v8h-21z"/>
      <path fill="#88ffdf" d="M48 23h3v3h-3zm39-8h2v2h-2zm69 13h3v3h-3zm19 21h2v2h-2zM31 57h2v2h-2z"/>
    </svg>
    <RobotLogo/>
  </div>
}

export function Bolt() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="ch-bolt">
    <path d="M7 1h10v2h4v4h2v10h-2v4h-4v2H7v-2H3v-4H1V7h2V3h4z" fill="#7a37ca"/>
    <path d="M7 1h10v2H5v4H3v9H1V7h2V3h4z" fill="#dfaaff"/>
    <path d="M21 7h2v10h-2v4h-4v2H7v-2h10v-2h2v-3h2z" fill="#4a249d"/>
    <path d="M12 4h5l-4 6h5L9 21l2-8H6z" fill="#fff1a7" stroke="#fff8d7" strokeWidth=".8"/>
  </svg>
}

function translate([x, y]: number[]) {
  return `translate(${x * 100}%,${y * 100}%)`
}

function Piece({ frame, previous, side, speed }: {
  frame: Frame; previous?: Frame; side: number; speed: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const pos = frame.positions[side]
  const via = frame.via?.[side]
  const start = previous?.positions[side]
  const duration = Math.min(380, 380 / speed)
  // Follow the two orthogonal steps, including turns around corners.
  useLayoutEffect(() => {
    if (!start || !via || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const motion = ref.current?.animate?.([start, via, pos].map(p => ({
      transform: translate(p), easing: 'ease-in-out'
    })), duration)
    return () => motion?.cancel()
  }, [start, via, pos, duration])
  const size = 100 / frame.size + '%'
  return <div ref={ref} className="bot" style={{
    width: size, height: size, transform: translate(pos),
    transitionDuration: via ? '0ms' : Math.min(290, 330/speed)+'ms'
  }}><Robot side={side}/></div>
}

export function Board({ frame, speed, previous }: { frame: Frame; speed: number; previous?: Frame }) {
  const n = frame.size
  const indices = Array.from({ length: n }, (_, i) => i)
  const place = ([x, y]: Point | number[]) => ({
    width: 100 / n + '%', height: 100 / n + '%', transform: translate([x, y])
  })
  return <div className="ch-grid" style={{ backgroundSize: 100/n + '% ' + 100/n + '%' }}
    role="img" aria-label={`Spelplan. Blå robot på ${frame.positions[0]}, röd på ${frame.positions[1]}.` +
      (frame.powerups?.length ? ' Blixtar på ' + frame.powerups.join(' och ') + '.' : '')}>
    {indices.map(i => <span key={i}>
      <small style={{ left: (i+.5)*100/n + '%', top: -18 }}>{i}</small>
      <small style={{ top: (i+.5)*100/n + '%', left: -18 }}>{i}</small>
    </span>)}
    {frame.obstacles.map(p => <div key={'r'+p} style={place(p)} className="block"><Rock/></div>)}
    {frame.crystals.map(p => <div key={'g'+p} style={place(p)} className="gem"><GemIcon gold={p[2]===3}/></div>)}
    {frame.powerups?.map(p => <div key={'p'+p} style={place(p)} className="powerup"><Bolt/></div>)}
    {frame.positions.map((_, i) => <Piece key={i} frame={frame} previous={previous} side={i} speed={speed}/>)}
    {frame.collected?.map(p => <div key={frame.turn+'p'+p} style={place(p)} className="pickup"><b>+{p[2]}</b></div>)}
  </div>
}
