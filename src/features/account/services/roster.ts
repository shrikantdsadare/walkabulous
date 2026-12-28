import type { Member, Team } from '../../../shared/types'

export type Roster = Team & { revision: number }
export type Edit = 'Create team' | 'Rename team' | 'Add member' | Member

export class RequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

export async function request<T>(path: string, sessionTag = '', method = 'GET', body?: object): Promise<T> {
  const response = await fetch('/api/v1/' + path, {
    method,
    cache: 'no-store',
    headers: {
      ...(sessionTag && { 'X-Session-Tag': sessionTag }),
      ...(method !== 'GET' && { 'X-Walk-Pack': '1', 'Content-Type': 'application/json' }),
    },
    body: JSON.stringify(body),
  })
  const data = response.status === 204 ? null : await response.json()
  if (!response.ok) throw new RequestError(response.status, data?.error || 'Request failed.')
  return data
}

export function saveRoster(tag: string, team: Roster | undefined, edit: Edit, name: string, goal: number) {
  if (edit === 'Create team') return request<Roster>('teams', tag, 'POST', { name })
  if (!team) throw new Error('Select a team first.')
  const path = 'teams/' + encodeURIComponent(team.id)
  const fields = { name, revision: team.revision }
  if (edit === 'Rename team') return request<Roster>(path, tag, 'PATCH', fields)
  const walkers = path + '/walkers'
  const body = { ...fields, goal }
  if (edit === 'Add member') return request<Roster>(walkers, tag, 'POST', body)
  return request<Roster>(walkers + '/' + encodeURIComponent(edit.id), tag, 'PATCH', body)
}
