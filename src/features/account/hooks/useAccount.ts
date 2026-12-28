import { useCallback, useEffect, useRef, useState } from 'react'
import { request, RequestError, saveRoster, type Roster, type Edit } from '../services/roster'

type Session = { signedIn: boolean, sessionTag?: string }
const loadTeams = (tag: string) => request<{ teams: Roster[] }>('teams', tag)

export function useAccount() {
  const [teams, setTeams] = useState<Roster[]>([])
  const [active, setActive] = useState('')
  const [status, setStatus] = useState<'loading' | 'guest' | 'ready' | 'failed'>('loading')
  const [edit, setEdit] = useState<Edit | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [conflict, setConflict] = useState<'stale' | 'review' | null>(null)
  const team = teams.find(item => item.id === active) ?? teams[0]
  const tag = useRef('')
  const channel = useRef<BroadcastChannel | null>(null)

  const clear = useCallback((message = '') => {
    tag.current = ''
    setTeams([])
    setActive('')
    setEdit(null)
    setError(message)
    setConflict(null)
    setBusy(false)
    setStatus('guest')
  }, [])

  useEffect(() => {
    let disposed = false
    const bus = typeof BroadcastChannel === 'function' ? new BroadcastChannel('walk-pack-session') : null
    channel.current = bus
    if (bus) bus.onmessage = event => {
      if (tag.current && event.data !== tag.current) clear('Session changed in another tab. Sign in again.')
    }

    async function load() {
      try {
        const session = await request<Session>('session')
        if (disposed) return
        if (!session.signedIn || !session.sessionTag) return clear()
        const current = session.sessionTag
        tag.current = current
        bus?.postMessage(current)
        const data = await loadTeams(current)
        if (disposed || current !== tag.current) return
        setTeams(data.teams)
        setStatus('ready')
      } catch (e) {
        if (disposed) return
        if (e instanceof RequestError && e.status === 401) clear()
        else if (tag.current) setStatus('failed')
        else clear('Unable to verify your session. Please try again.')
      }
    }

    async function checkSession() {
      const current = tag.current
      if (!current) return
      const session = await request<Session>('session').catch(() => null)
      if (disposed || current !== tag.current) return
      if (!session?.signedIn || session.sessionTag !== current) clear('Please sign in again.')
    }

    function restore(event: PageTransitionEvent) {
      if (event.persisted) window.location.reload()
    }
    window.addEventListener('pageshow', restore)
    window.addEventListener('focus', checkSession)
    void load()
    return () => {
      disposed = true
      tag.current = ''
      bus?.close()
      window.removeEventListener('pageshow', restore)
      window.removeEventListener('focus', checkSession)
    }
  }, [clear])

  function open(next: Edit | null) {
    if (busy) return
    setConflict(null)
    setError('')
    setEdit(next)
  }

  async function submit(name?: string, goal = 0) {
    const current = tag.current
    if (busy || !current) return
    setBusy(true)
    setError('')
    try {
      if (name === undefined) {
        await request('logout', current, 'POST', {})
        if (current !== tag.current) return
        channel.current?.postMessage(null)
        clear()
      } else if (edit && conflict === 'stale') {
        const data = await loadTeams(current)
        if (current !== tag.current) return
        const latest = data.teams.find(item => item.id === team?.id)
        if (!latest || (typeof edit === 'object' && !latest.members.some(m => m.id === edit.id))) {
          setError('The original record is unavailable. Cancel this edit and reload.')
          return
        }
        setActive(latest.id)
        setTeams(data.teams)
        setConflict('review')
      } else if (edit) {
        const updated = await saveRoster(current, team, edit, name.trim(), goal)
        if (current !== tag.current) return
        setTeams(edit === 'Create team' ? [...teams, updated] :
          teams.map(item => item.id === updated.id ? updated : item))
        setActive(updated.id)
        setEdit(null)
        setConflict(null)
      }
    } catch (e) {
      if (current !== tag.current) return
      if (e instanceof RequestError && e.status === 401) {
        clear('Your session has expired. Sign in again.')
      } else if (e instanceof RequestError && e.status === 412) {
        setConflict('stale')
        setError('Your roster changed. Refresh to compare the latest details with your draft.')
      } else {
        setError(e instanceof RequestError ? e.message : 'Connection failed. Please try again.')
      }
    } finally {
      if (current === tag.current) setBusy(false)
    }
  }

  return { teams, team, setActive, status, error, edit, open, busy, submit, conflict }
}
