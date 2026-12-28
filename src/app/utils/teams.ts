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
