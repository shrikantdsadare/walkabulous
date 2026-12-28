import { useCallback, useEffect, useRef, useState } from 'react'
import { request, RequestError, saveRoster, type Roster, type Edit } from '../services/roster'

import type { Patch } from '../utils/changes'

type Session = { signedIn: boolean, sessionTag?: string }
const loadTeams = (tag: string) => request<{ teams: Roster[] }>('teams', tag)

export function useAccount() {
  const [locked, setLocked] = useState(false)
  const [review, setReview] = useState<{ latest: Roster, patch: Patch } | null>(null)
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
    setLocked(false)
    setReview(null)
    setTeams([])
    setActive('')
    setEdit(null)
    setError(message)
    setConflict(null)
    setBusy(false)
    setStatus('guest')
  }, [])

  const checkSession = useCallback(async () => {
    const current = tag.current
    if (!current) return
    const session = await request<Session>('session').catch(() => null)
    if (current !== tag.current) return
    if (!session) setLocked(true)
    else if (!session.signedIn || session.sessionTag !== current) clear('Please sign in again.')
    else setLocked(false)
  }, [clear])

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
  }, [clear, checkSession])

  function open(next: Edit | null) {
    if (busy) return
    setConflict(null)
    setError('')
    setEdit(next)
  }

  async function patchTeam(patch: Patch) {
    const current = tag.current
    if (!team || busy || !current || review) return false
    const path = 'entries' in patch ? 'entries' : 'goals'
    if ('entries' in patch && patch.entries.length > 1000) {
      setError('Save up to 1,000 entries at a time. Revert some edits to continue.')
      return false
    }
    if ('entries' in patch && !patch.entries.length) return true
    setBusy(true)
    setError('')
    try {
      try {
        const updated = await request<Roster>('teams/' + encodeURIComponent(team.id) + '/' + path,
          current, 'PATCH', { revision: team.revision, ...patch })
        if (current !== tag.current) return false
        setTeams(teams.map(item => item.id === updated.id ? updated : item))
        return true
      } catch (e) {
        if (current !== tag.current) return false
        if (!(e instanceof RequestError) || e.status !== 412) throw e
        const { teams } = await loadTeams(current)
        if (current !== tag.current) return false
        const latest = teams.find(t => t.id === team.id)
        if (!latest) setError('This team is unavailable. Cancel your edits and reload.')
        else setReview({ latest, patch })
      }
    } catch (e) {
      if (current !== tag.current) return false
      if (e instanceof RequestError && e.status === 401) clear('Your session has expired. Sign in again.')
      else setError(e instanceof RequestError ? e.message : 'Connection failed. Please try again.')
    } finally {
      if (current === tag.current) setBusy(false)
    }
    return false
  }

  async function importRequest<T>(action: 'preview' | 'commit' | 'refresh', body?: object) {
    const current = tag.current
    if (!team || !current || locked) throw new Error('Check your session.')
    const path = 'teams/' + encodeURIComponent(team.id) + '/imports/'
    try {
      const data = action === 'refresh'
        ? (await loadTeams(current)).teams.find(t => t.id === team.id)
        : await request<T>(path + action, current, 'POST', body)
      if (!data || current !== tag.current) throw new Error('Team unavailable.')
      return data as T
    } catch (e) {
      if (current === tag.current && e instanceof RequestError && e.status === 401) {
        clear('Your session has expired. Sign in again.')
      }
      throw e
    }
  }

  function replaceTeam(updated: Roster) {
    if (tag.current) setTeams(previous => previous.map(item => item.id === updated.id ? updated : item))
  }

  function closeReview() {
    if (!review) return
    setTeams(teams.map(item => item.id === review.latest.id ? review.latest : item))
    setReview(null)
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

  return {
    teams, team, setActive, patchTeam, review, closeReview, status, error, edit, open, busy,
    submit, conflict, locked, checkSession, importRequest, replaceTeam,
  }
}
