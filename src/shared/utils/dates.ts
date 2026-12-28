import type { Team } from '../types'

export const today = () => {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

export function latest(team: Team) {
  return team.members.flatMap(member => Object.keys(member.steps)).sort().at(-1) ?? today()
}
