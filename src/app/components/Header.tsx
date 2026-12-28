import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Footprints, LayoutDashboard, Moon, NotebookPen, Plus, Sun, UsersRound } from 'lucide-react'
import type { Page, useTeams } from '../hooks/useTeams'
import { useTheme } from '../../shared/hooks/useTheme'
import s from './Header.module.css'

const items = { Dashboard: LayoutDashboard, 'Step log': NotebookPen, Members: UsersRound }

export function Header({ state }: { state: ReturnType<typeof useTeams> }) {
  const { next, toggle } = useTheme()
  const themeLabel = 'Switch to ' + next + ' mode'
  const [expanded, set] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  useEffect(() => {
    function close(e: PointerEvent) {
      if (!menu.current?.contains(e.target as Node)) set(false)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [])

  return (
    <header className={s.header}>
      <div className={s.inner}>
        <button className={s.brand} onClick={() => state.go('Dashboard')}>
          <span><Footprints size={26} strokeWidth={2.5}/></span>Walk Pack
        </button>
        <nav className={s.nav}>
          {(Object.keys(items) as Page[]).map(page => {
            const Icon = items[page]
            return <button key={page} aria-current={state.page === page ? 'page' : undefined}
              onClick={() => state.go(page)}><Icon size={18}/>{page}</button>
          })}
        </nav>
        <button className={s.theme} onClick={toggle} aria-label={themeLabel} title={themeLabel}>
          {next === 'light' ? <Sun size={20} /> : <Moon size={20} />}
        </button>
        <div ref={menu} className={s.teams} onKeyDown={e => {
          if (e.key === 'Escape') set(false)
        }} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) set(false) }}>
          <button aria-expanded={expanded} aria-label={'Switch team, ' + state.team?.name}
            onClick={() => set(!expanded)} className={s.switcher}>
            <span><UsersRound size={17}/></span><b>{state.team?.name}</b><ChevronDown size={16}/>
          </button>
          {expanded && <div className={s.list}>
            <p>Switch team</p>
            {state.teams.map(t => <button key={t.id} onClick={() => {
              set(false)
              state.choose(t)
            }}>{t.name}{t.id === 'demo' && ' (sample)'}{state.team?.id === t.id && <Check size={16}/>}</button>)}
            <button onClick={() => { set(false); state.open('Create team') }}><Plus size={17}/>Create team</button>
          </div>}
        </div>
      </div>
    </header>
  )
}
