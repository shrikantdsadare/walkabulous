import Papa from 'papaparse'
import { normalizeName } from '../../../shared/utils/names'
import type { Member, Team } from '../../../shared/types'
import { getDayColumns } from './getDayColumns'

function clean(value: string) {
  return value.trim().replace(/\s+/g, ' ').normalize('NFC')
}

function count(value: string, row: number, label: string) {
  if (!/^\d{1,6}$/.test(value)) {
    throw new Error(`Row ${row} · ${label} must be a whole number from 0 to 999,999.`)
  }
  return Number(value)
}

function getColumns(headers: string[]) {
  const first = headers.indexOf('first name')
  const last = headers.indexOf('last name')
  const goal = headers.indexOf('daily step goal')
  const dates = getDayColumns(headers)
  const validDates = new Set(dates.map(column => column.index))
  if (first === -1 || !dates.length) {
    throw new Error('Include First Name and at least one daily column in YYYY-MM-DD format.')
  }
  if (headers.filter(Boolean).length !== new Set(headers.filter(Boolean)).size) {
    throw new Error('Duplicate column names found. Keep only one column for each date and field.')
  }
  if (headers.some((label, i) =>
    /^\d/.test(label) && !validDates.has(i),
  )) {
    throw new Error('Check the dates. Use a valid calendar date in YYYY-MM-DD format.')
  }
  return { first, last, goal, dates }
}

export function prepareImport(csv: string, team: Team) {
  const result = Papa.parse<string[]>(csv, {
    delimiter: ',',
    skipEmptyLines: 'greedy',
    preview: 1002,
  })
  const [header, ...rows] = result.data
  if (result.errors.length) throw new Error('Check the CSV for missing or extra quotation marks.')
  if (!header || !rows.length) throw new Error('Include a header and at least one member row.')
  const { first, last, goal, dates } = getColumns(header.map(normalizeName))
  if (result.meta.truncated || rows.length > 1000 || rows.length * dates.length > 50000) {
    throw new Error('Split the report into smaller files of up to 1,000 people and 50,000 daily values.')
  }

  const members = new Map<string, Member>()
  for (const member of team.members) {
    const key = normalizeName(member.name)
    if (members.has(key)) throw new Error('Give each team member a unique name before importing.')
    members.set(key, member)
  }
  const seen = new Set<string>()
  const days = new Set<string>()
  const matches: { name: string, isNew: boolean, total: number }[] = []
  let changed = 0
  let skipped = 0

  for (const [index, row] of rows.entries()) {
    const line = index + 2
    if (row.length !== header.length) throw new Error(`Row ${line} has the wrong number of columns.`)
    const name = clean([row[first], row[last]].join(' '))
    const key = normalizeName(name)
    if (!name || name.length > 80) throw new Error(`Row ${line} needs a name of 1 to 80 characters.`)
    if (seen.has(key)) throw new Error(`Duplicate name in row ${line}. Give each person a unique name.`)
    seen.add(key)
    const previous = members.get(key)
    const steps = { ...previous?.steps }
    let total = 0
    let recorded = false
    for (const column of dates) {
      const value = row[column.index]?.trim()
      if (!value) continue
      const daily = count(value, line, column.day)
      if (steps[column.day] !== undefined && steps[column.day] !== daily) changed++
      steps[column.day] = daily
      total += daily
      days.add(column.day)
      recorded = true
    }
    if (!recorded) {
      skipped++
      continue
    }
    const target = row[goal]?.trim()
    const member = previous ?? {
      id: crypto.randomUUID(),
      name,
      goal: (target && count(target, line, 'Daily Step Goal')) || 10000,
    }
    members.set(key, { ...member, steps })
    matches.push({ name: member.name, isNew: !previous, total })
  }

  const range = [...days].sort()
  const day = range.at(-1)
  if (!day) throw new Error('No daily step counts found. Enter a whole number or zero for at least one day.')
  return {
    team: { ...team, members: [...members.values()] },
    matches,
    changed,
    skipped,
    start: range[0],
    day,
  }
}
