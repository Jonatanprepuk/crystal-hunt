import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'

const storageKey = 'csa:crystal-hunt:output-height'
const min = 18
const max = 58
const initial = 30

function readHeight() {
  try {
    const saved = Number(localStorage.getItem(storageKey))
    if (saved >= min && saved <= max) return saved
  } catch { /* Local storage is optional. */ }
  return initial
}

interface Props {
  panelRef: RefObject<HTMLDivElement>
  collapsed: boolean
  children: ReactNode
}

export function OutputPanel({ panelRef, collapsed, children }: Props) {
  // A share of the workspace keeps both panes usable when the window changes size.
  const [height, setHeight] = useState(readHeight)
  const drag = useRef<{ id: number; y: number; start: number; area: number }>()
  const resize = (value: number) => setHeight(Math.min(max, Math.max(min, value)))

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try { localStorage.setItem(storageKey, String(height)) } catch { /* Optional. */ }
    }, 120)
    return () => clearTimeout(timer)
  }, [height])

  return <div ref={panelRef} className="ch-output" style={{ height: collapsed ? 'auto' : height + '%' }}>
    {!collapsed && <div className="ch-resize" role="separator" tabIndex={0}
      aria-label="Höjd på konsol och resultat" aria-orientation="horizontal"
      aria-controls="output-content" aria-valuemin={min} aria-valuemax={max}
      aria-valuenow={Math.round(height)} aria-valuetext={Math.round(height) + ' % av arbetsytan'}
      title="Dra eller använd upp- och nedpilarna för att ändra höjden. Dubbelklicka för att återställa."
      onPointerDown={event => {
        const area = panelRef.current?.parentElement?.clientHeight
        if (!event.isPrimary || event.button !== 0 || !area) return
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current = { id: event.pointerId, y: event.clientY, start: height, area }
      }}
      onPointerMove={event => {
        const d = drag.current
        if (d && d.id === event.pointerId) resize(d.start + 100 * (d.y - event.clientY) / d.area)
      }}
      onLostPointerCapture={() => { drag.current = undefined }}
      onDoubleClick={() => setHeight(initial)}
      onKeyDown={event => {
        switch (event.key) {
          case 'ArrowUp': resize(height + 2); break
          case 'ArrowDown': resize(height - 2); break
          case 'Home': setHeight(min); break
          case 'End': setHeight(max); break
          case 'Enter': setHeight(initial); break
          default: return
        }
        event.preventDefault()
      }}
    />}
    {children}
  </div>
}
