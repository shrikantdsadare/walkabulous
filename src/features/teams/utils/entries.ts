import type { Team } from '../../../shared/types'

export type Drafts = Record<string, Record<string, string>>

export function moveDay(day: string, direction: number) {
  const date = new Date(day)
  date.setUTCDate(date.getUTCDate() + direction)
  return date.toISOString().slice(0, 10)
}

export function validCount(value: string) {
  return value === '' || (/^\d+$/.test(value) && Number(value) <= 999999)
}

export function applyEntries(team: Team, drafts: Drafts) {
  const members = team.members.map(member => {
    const entries = drafts[member.id]
    if (!entries) return member
    const steps = { ...member.steps }
    for (const [day, value] of Object.entries(entries)) {
      if (!validCount(value)) throw new Error('Invalid step count')
      if (value === '') delete steps[day]
      else steps[day] = Number(value)
    }
    return { ...member, steps }
  })
  return { ...team, members }
}

export function changedEntry(saved: number | undefined, value: string) {
  const count = value === '' ? undefined : Number(value)
  return !validCount(value) || saved !== count
}

export function rebaseDrafts(team: Team, drafts: Drafts) {
  const remaining: Drafts = {}
  for (const member of team.members) {
    const edits = drafts[member.id]
    if (edits) {
      remaining[member.id] = Object.fromEntries(
        Object.entries(edits).filter(([day, value]) => changedEntry(member.steps[day], value)),
      )
    }
  }
  return remaining
}
