import type { Team } from '../../shared/types'
import { demo } from '../utils/teams'

export const key = 'walk-pack.v1'
export interface Store { teams: Team[], active: string }

function validTeam(team: Team) {
  if (typeof team.id !== 'string' || typeof team.name !== 'string' || !Array.isArray(team.members)) return false
  return team.members.every(member =>
    typeof member.id === 'string' && typeof member.name === 'string' &&
    Number.isInteger(member.goal) && member.goal > 0 && member.goal <= 999999 &&
    typeof member.steps === 'object' && !Array.isArray(member.steps) &&
    Object.entries(member.steps).every(([date, count]) =>
      /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= '0001-01-01' &&
      new Date(date).toISOString().slice(0, 10) === date &&
      Number.isInteger(count) && count >= 0 && count <= 999999))
}

interface Snapshot {
  data: Store
  revision: string | null
}

type WriteResult =
  | { status: 'saved', snapshot: Snapshot }
  | { status: 'conflict' | 'unavailable' }

export function load(): Snapshot | null {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return { revision: raw, data: { teams: [demo()], active: 'demo' } }
    const data: Store = JSON.parse(raw)
    if (!data.teams.every(validTeam) || !data.teams.some(t => t.id === data.active)) return null
    return { revision: raw, data }
  } catch {
    return null
  }
}

// Compare the exact bytes read, including whitespace from older versions.
// This catches stale tabs but does not make localStorage writes atomic.
export function saveStore(previous: Snapshot, data: Store): WriteResult {
  try {
    if (localStorage.getItem(key) !== previous.revision) return { status: 'conflict' }
    const revision = JSON.stringify(data)
    localStorage.setItem(key, revision)
    return { status: 'saved', snapshot: { data, revision } }
  } catch {
    return { status: 'unavailable' }
  }
}
