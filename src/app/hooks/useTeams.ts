import { useState } from 'react'
import type { Team } from '../../shared/types'
import { key, latest, load, type Store } from '../utils/teams'

export type Page = 'Dashboard' | 'Step log' | 'Members'
export type Dialog = 'Create team' | 'Import CSV'
export function useTeams() {
  const [snapshot, setSnapshot] = useState(load)
  const data = snapshot?.data
  const [page, navigate] = useState<Page>('Dashboard')
  const [dirty, setDirty] = useState(false)
  const [dialog, open] = useState<Dialog | null>(null)
  const [message, notify] = useState('')
  const [error, fail] = useState('')
  const team = data?.teams.find(t => t.id === data.active)
  const [day, setDay] = useState(() => team ? latest(team) : '')
  const [revision, bump] = useState(0)

  function go(next: Page) {
    if (dirty && next !== page && !window.confirm('Discard unsaved step edits?')) return
    navigate(next)
    notify('')
    fail('')
    open(null)
    window.scrollTo(0, 0)
  }

  function persist(next: Store) {
    try {
      if (localStorage.getItem(key) !== snapshot?.raw) {
        fail('Team data changed in another tab. Reload before saving to avoid overwriting changes.')
        return false
      }
      const raw = JSON.stringify(next)
      localStorage.setItem(key, raw)
      setSnapshot({ data: next, raw })
      fail('')
      return true
    } catch {
      fail('Could not save. Check browser storage space and permissions.')
      return false
    }
  }

  function choose(next: Team, create = false) {
    if (dirty && !window.confirm('Discard unsaved step edits?')) return
    if (!data) return
    const teams = create ? [...data.teams, next] : data.teams
    if (!persist({ teams, active: next.id })) return
    setDay(latest(next))
    window.scrollTo(0, 0)
    navigate('Dashboard')
    open(null)
    notify('')
  }

  function save(updated: Team, date?: string) {
    if (!data) return
    const teams = data.teams.map(t => t.id === updated.id ? updated : t)
    if (!persist({ ...data, teams })) return
    bump(n => n + 1)
    if (date) {
      setDay(date)
      navigate('Dashboard')
      open(null)
      window.scrollTo(0, 0)
      notify(dialog ? 'Report imported' : 'Steps saved')
    } else notify('Team updated')
  }

  return { team, teams: data?.teams ?? [], day, page, dialog, message, error,
    revision, setDirty, go, open, choose, save, notify, setDay }
}
