import { z } from 'zod'
import type { ImportInput, ImportPreview } from '../../src/shared/imports.ts'
import type { Team } from '../../src/shared/types.ts'
import { normalizeName } from '../../src/shared/utils/names.ts'
import { TeamError } from '../teams/repository.ts'

const input = z.strictObject({
  revision: z.int().positive().max(2147483647),
  source: z.enum(['csv', 'local']),
  rows: z.array(z.unknown()).min(1).max(1000),
})
const confirmation = input.extend({ token: z.string().regex(/^[\w-]{43}$/) })
const row = z.strictObject({
  name: z.string().transform(value => value.trim().replace(/\s+/g, ' ').normalize('NFC'))
    .pipe(z.string().min(1).max(80).refine(value => !/[\p{Cc}\p{Cs}]/u.test(value))),
  goal: z.int().min(1).max(999999),
  steps: z.unknown(),
})
const calendar = z.iso.date()

function invalid(message: string): never {
  throw new TeamError(422, message)
}

export function parseInput(raw: unknown, commit: boolean): ImportInput & { token?: string } {
  const parsed = (commit ? confirmation : input).safeParse(raw)
  if (!parsed.success) invalid('Check the import details. Include between 1 and 1,000 people.')
  const { rows, ...fields } = parsed.data
  const names = new Set<string>()
  let cells = 0
  const people = rows.map((item, index) => {
    const label = 'Member ' + (index + 1)
    const result = row.safeParse(item)
    if (!result.success) invalid(label + ' needs a valid name and daily goal.')
    const { name, goal, steps } = result.data
    const key = normalizeName(name)
    if (names.has(key)) invalid(label + ' has a duplicate name. Give each person a distinct name.')
    names.add(key)
    if (!steps || typeof steps !== 'object' || Array.isArray(steps)) invalid(label + ' needs a daily log.')
    const dates = Object.keys(steps).sort()
    cells += dates.length
    if (cells > 50000) invalid('Split the import into batches of at most 50,000 daily counts.')
    if (!dates.length && fields.source === 'csv') invalid(label + ' needs a recorded count.')
    const counts: Record<string, number> = {}
    for (const date of dates) {
      const value = (steps as Record<string, unknown>)[date]
      if (date.startsWith('0000') || !calendar.safeParse(date).success ||
        typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 999999) {
        invalid(label + ' needs valid dates and whole step counts from 0 to 999,999.')
      }
      counts[date] = value
    }
    return { name, goal, steps: counts }
  })
  return { ...fields, rows: people }
}

export function plan(team: Team, input: ImportInput): Omit<ImportPreview, 'token'> {
  const byName = new Map(team.members.map(member => [normalizeName(member.name), member]))
  const summary = { added: 0, matched: 0, inserted: 0, replaced: 0, unchanged: 0, total: 0 }
  const matches = input.rows.map(({ name, goal, steps }) => {
    const member = byName.get(normalizeName(name))
    if (member) summary.matched++
    else summary.added++
    const changes: ImportPreview['matches'][number]['changes'] = []
    for (const [date, after] of Object.entries(steps)) {
      const before = member?.steps[date]
      summary.total += after
      if (before === undefined) summary.inserted++
      else if (before === after) summary.unchanged++
      else {
        summary.replaced++
        changes.push({ date, before, after })
      }
    }
    return { name: member?.name ?? name, walkerId: member?.id ?? null, goal: member?.goal ?? goal, changes }
  })
  return { summary, matches }
}
