import { expect, test } from 'vitest'
import { parseInput, plan } from './plan.ts'

const row = { name: 'Mira', goal: 10000, steps: { '2024-03-01': 1 } }
const body = { revision: 1, source: 'csv', rows: [row] }

test('normalizes names and rejects duplicate people, invalid fields and hidden input', () => {
  expect(parseInput({ ...body, rows: [{ ...row, name: '  Mira   A ' }] }, false).rows[0]?.name).toBe('Mira A')
  for (const fields of [
    { name: 'mIRA ' }, { goal: 0, name: 'B' }, { name: 'B', id: 'secret' },
    { name: '   ' }, { name: 'B', steps: { '0000-01-01': 1 } },
    { name: 'B', steps: { constructor: 2 } }, { name: 'B', steps: { '2024-02-30': 2 } },
  ]) {
    expect(() => parseInput({ ...body, rows: [row, { ...row, ...fields }] }, false)).toThrow()
  }
  expect(() => parseInput({ ...body, filename: 'private.csv' }, false)).toThrow()
})

test('server enforces both import limits independently and preserves all zero values', () => {
  const steps = Object.fromEntries(Array.from({ length: 50 }, (_, i) => [String(2000 + i) + '-01-01', 0]))
  const rows = Array.from({ length: 1000 }, (_, i) => ({ name: 'Member ' + i, goal: 8000, steps }))
  const input = parseInput({ ...body, rows }, false)
  expect(plan({ id: 'id', name: 'Test', members: [] }, input).summary)
    .toMatchObject({ inserted: 50000, added: 1000, total: 0 })
  expect(() => parseInput({ ...body, rows: [...rows, row] }, false)).toThrow()
  expect(() => parseInput({ ...body, rows: [{ ...row, steps: { ...steps, ...row.steps } }, ...rows.slice(1)] },
    false)).toThrow(/50,000/)
})
