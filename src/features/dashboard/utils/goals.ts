import type { Team } from '../../../shared/types'

export function currentGoal(team: Team, person: string) {
  const goals = new Set(team.members.filter(m => !person || m.id === person).map(m => m.goal))
  return goals.size === 1 ? String([...goals][0]) : ''
}

export function changeGoal(team: Team, person: string, goal: number) {
  if (!Number.isInteger(goal) || goal < 1 || goal > 999999) return null
  return {
    ...team,
    members: team.members.map(m => !person || m.id === person ? { ...m, goal } : m),
  }
}
