import type { Team } from '../../shared/types'

export const today = () => {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

export function latest(team: Team) {
  return team.members.flatMap(member => Object.keys(member.steps)).sort().at(-1) ?? today()
}

export function demo(): Team {
  const names = ['Ananya Rao', 'Arjun Mehta', 'Priya Sharma', 'Kabir Singh', 'Neha Patel']
  const end = new Date(today())
  end.setUTCDate(end.getUTCDate() - end.getUTCDay())
  const members = names.map((name, i) => {
    const steps: Record<string, number> = {}
    for (let n = 0; n < 90; n++) {
      const date = new Date(end)
      date.setUTCDate(end.getUTCDate() - n)
      const variance = Math.sin((n + 2) * (i + 3) * 17) * 1850
      const base = [9530, 13100, 10300, 8600, 11700, 8100, 9800][n % 7]!
      steps[date.toISOString().slice(0, 10)] = Math.round((base - i * 695 + variance) * (n < 7 ? 0.8 : 0.69))
    }
    return { id: String(i), name, steps, goal: 6500 }
  })
  return { id: 'demo', name: 'Pace Setters', members }
}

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

export function load() {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return { raw, data: { teams: [demo()], active: 'demo' } }
    const data: Store = JSON.parse(raw)
    if (!data.teams.every(validTeam) || !data.teams.some(t => t.id === data.active)) return null
    return { raw, data }
  } catch {
    return null
  }
}
