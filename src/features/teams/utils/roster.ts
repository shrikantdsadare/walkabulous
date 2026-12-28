import type { Member, Team } from '../../../shared/types'
import { normalizeName } from '../../../shared/utils/names'

export type Edit = 'rename' | 'add' | Member

export function updateRoster(
  team: Team,
  teamNames: string[],
  edit: Edit,
  rawName: string,
  goal: number,
): Team | string {
  const name = rawName.trim().replace(/\s+/g, ' ').normalize('NFC')
  if (!name) return 'Enter a name.'
  const canonical = normalizeName(name)
  if (edit === 'rename') {
    if (name.length > 40) return 'Use 40 characters or fewer.'
    if (teamNames.some(other => other !== team.name && normalizeName(other) === canonical)) {
      return 'This team name is already in use.'
    }
    return { ...team, name }
  }

  if (name.length > 80) return 'Use 80 characters or fewer.'
  if (!Number.isInteger(goal) || goal < 1 || goal > 999999) {
    return 'Enter a whole number from 1 to 999,999.'
  }
  const duplicate = team.members.some(member =>
    (edit === 'add' || edit.id !== member.id) && normalizeName(member.name) === canonical,
  )
  if (duplicate) return 'This name is already in the team. Add a middle name or initial to distinguish members.'

  if (edit === 'add') {
    const member = { id: crypto.randomUUID(), name, goal, steps: {} }
    return { ...team, members: [...team.members, member] }
  }

  const members = team.members.map(member =>
    member.id === edit.id ? { ...member, name, goal } : member,
  )
  return { ...team, members }
}
