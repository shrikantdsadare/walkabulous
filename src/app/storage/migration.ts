import { load } from './localTeams'
import type { Member, Team } from '../../shared/types'
import { normalizeName } from '../../shared/utils/names'

// Divide large local histories into separately reviewed imports. Do not let two
// people with the same normalized name silently match across different parts.
export function parts(team: Team): Team[] {
  const batches: Member[][] = []
  let group: Member[] = []
  let size = 0
  const seen = new Set<string>()
  for (const member of team.members) {
    const key = normalizeName(member.name)
    if (seen.has(key)) throw new Error('Resolve duplicate names in your local team before copying.')
    seen.add(key)
    const dates = Object.entries(member.steps).sort(([a], [b]) => a.localeCompare(b))
    for (let i = 0; i < Math.max(1, dates.length); i += 50000) {
      const slice = dates.slice(i, i + 50000)
      if (group.length === 1000 || size + slice.length > 50000) {
        batches.push(group)
        group = []
        size = 0
      }
      group.push({ ...member, steps: Object.fromEntries(slice) })
      size += slice.length
    }
  }
  if (group.length) batches.push(group)
  if (batches.length === 1) return [team]
  return batches.map((members, index) => ({
    id: team.id + ':part:' + index,
    name: team.name + ' · Part ' + (index + 1) + ' of ' + batches.length,
    members,
  }))
}

export function readLocalTeams(): Team[] {
  const snapshot = load()
  if (!snapshot) throw new Error('Cannot read teams in this browser. Your local data has not been changed.')
  if (!snapshot.revision) return []
  return snapshot.data.teams.flatMap(team => {
    if (team.id !== 'demo') return parts(team)
    // Built-in walkers have numeric IDs. Even an edited sample may contain generated counts.
    return parts({
      ...team,
      name: team.name + ' (added members only)',
      members: team.members.filter(member => !/^\d+$/.test(member.id)),
    })
  })
}
