import { Icon } from './Art'

const icons = {
  Kod: 'code', Guide: 'book', Funktioner: 'braces',
  Konsol: 'terminal', Resultat: 'chart'
} as const

type Name = keyof typeof icons

interface Props<T extends Name> {
  label: string
  tabs: readonly T[]
  selected: T
  onSelect: (tab: T) => void
}

export function TabBar<T extends Name>({ label, tabs, selected, onSelect }: Props<T>) {
  return <div className="ch-tabs" role="tablist" aria-label={label}>
    {tabs.map((name, i) => <button key={name} id={`tab-${name}`} role="tab"
      aria-selected={selected === name} aria-controls={`panel-${name}`}
      tabIndex={selected === name ? 0 : -1} onClick={() => onSelect(name)}
      onKeyDown={event => {
        let next
        switch (event.key) {
          case 'ArrowLeft': next = (i + tabs.length - 1) % tabs.length; break
          case 'ArrowRight': next = (i + 1) % tabs.length; break
          case 'Home': next = 0; break
          case 'End': next = tabs.length - 1; break
          default: return
        }
        event.preventDefault()
        onSelect(tabs[next])
        document.getElementById(`tab-${tabs[next]}`)?.focus()
      }}>
      <Icon name={icons[name]}/>{name}
    </button>)}
  </div>
}

export function panelProps(name: Name, selected: Name) {
  return {
    id: `panel-${name}`, role: 'tabpanel', 'aria-labelledby': `tab-${name}`,
    hidden: name !== selected, tabIndex: name === 'Kod' ? undefined : 0
  }
}
