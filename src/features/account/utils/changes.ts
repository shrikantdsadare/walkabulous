import type { Team } from '../../../shared/types'

export type Entry = { walkerId: string, date: string, steps: number | null }
export type Patch = { entries: Entry[] } | { walkerId: string | null, goal: number }

export function stepPatch(before: Team, after: Team) {
  const original = new Map(before.members.map(member => [member.id, member]))
  const entries: Entry[] = []
  for (const member of after.members) {
    const old = original.get(member.id)
    if (!old || old === member) continue
    const dates = new Set([...Object.keys(old.steps), ...Object.keys(member.steps)])
    for (const date of dates) {
      if (old.steps[date] === member.steps[date]) continue
      entries.push({ walkerId: member.id, date, steps: member.steps[date] ?? null })
    }
  }
  return { entries }
}

export function comparison(team: Team, patch: Patch) {
  if ('entries' in patch) {
    const members = new Map(team.members.map(member => [member.id, member]))
    return patch.entries.map(({ walkerId, date, steps }) => {
      const member = members.get(walkerId)
      return {
        label: member ? member.name + ' · ' + date : 'Missing member',
        latest: member?.steps[date] ?? 'No record',
        draft: steps ?? 'Remove',
      }
    })
  }
  return team.members.filter(member => !patch.walkerId || member.id === patch.walkerId)
    .map(member => ({ label: member.name, latest: member.goal, draft: patch.goal }))
}
