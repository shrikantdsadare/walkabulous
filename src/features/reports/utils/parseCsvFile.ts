import type { ImportRow } from '../../../shared/imports'
import { prepareImport } from './importReport'

export async function readCsv(file: File) {
  if (!/\.csv$/i.test(file.name) || file.size > 1024 * 1024) {
    throw new Error('Choose a CSV file up to 1 MB.')
  }
  const text = await file.text()
  if (text.includes('\uFFFD') || text.includes('\0')) {
    throw new Error('Save the file as UTF-8 CSV and try again.')
  }
  return text
}

// Parse against an empty roster so the server receives only values from the file.
// Matching, overwrites and preservation of existing goals use the authorized snapshot.
export async function parseCsvFile(file: File) {
  const csv = await readCsv(file)
  const { team, skipped } = prepareImport(csv, { id: '', name: '', members: [] })
  const rows: ImportRow[] = team.members.map(({ name, goal, steps }) => ({ name, goal, steps }))
  return { rows, skipped }
}
