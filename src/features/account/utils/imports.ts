import type { ImportPreview, ImportResult, ImportRow } from '../../../shared/imports'
import { normalizeName } from '../../../shared/utils/names'

export function describe(rows: ImportRow[]) {
  const dates = rows.flatMap(row => Object.keys(row.steps)).sort()
  const total = rows.reduce((sum, row) => sum + rowTotal(row), 0)
  const range = dates.length ? dates[0] + ' to ' + dates.at(-1) : 'No daily entries'
  return { total, range, day: dates.at(-1) }
}

export function rowTotal(row: ImportRow) {
  return Object.values(row.steps).reduce((sum, count) => sum + count, 0)
}

export function reconcile(rows: ImportRow[], preview: ImportPreview, result: ImportResult) {
  const { team, receipt } = result
  const members = new Map(team.members.map(member => [normalizeName(member.name), member]))
  const matches = new Map(preview.matches.map(match => [normalizeName(match.name), match]))
  const { total, day } = describe(rows)
  const retained = rows.filter(row => {
    const match = matches.get(normalizeName(row.name))
    return match && match.goal !== row.goal
  }).length
  const exact = rows.every(row => {
    const key = normalizeName(row.name)
    const member = members.get(key)
    const match = matches.get(key)
    return member && match && member.goal === match.goal &&
      (!match.walkerId || member.id === match.walkerId) &&
      Object.entries(row.steps).every(([date, count]) => member.steps[date] === count)
  })
  const confirmed = exact && total === receipt.total && receipt.added + receipt.matched === rows.length
    && receipt.revision <= team.revision &&
    Object.entries(preview.summary).every(([key, count]) => receipt[key as keyof typeof receipt] === count)
  return { day, retained, message: confirmed
    ? `Import verified · ${rows.length} members · ${total.toLocaleString('en-IN')} steps`
    : 'The import was recorded, but the latest team differs from your preview. Review the team before importing again.' }
}
