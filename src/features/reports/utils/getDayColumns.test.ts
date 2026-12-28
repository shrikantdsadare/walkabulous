import { expect, test } from 'vitest'
import { getDayColumns } from './getDayColumns'

test('keeps original column positions across a month boundary', () => {
  expect(getDayColumns(['First Name', ' Total Steps', '2026-11-30', ' 2026-12-01 ']))
    .toEqual([{ day: '2026-11-30', index: 2 }, { day: '2026-12-01', index: 3 }])
})

test('ignores invalid dates and accepts leap days', () => {
  expect(getDayColumns(['2026-02-29', '2026-13-01', '2024-02-29', '01/12/2026']))
    .toEqual([{ day: '2024-02-29', index: 2 }])
})

test.each([7, 30, 57])('detects all %i days without assuming a fixed duration', length => {
  const days = Array.from({ length }, (_, i) =>
    new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10),
  )
  expect(getDayColumns(['Total Steps', ...days]).map(column => column.day)).toEqual(days)
})
