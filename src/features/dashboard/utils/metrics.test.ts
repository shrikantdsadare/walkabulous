import { expect, test } from 'vitest'
import type { Member } from '../../../shared/types'
import { bounds, report } from './metrics'

const members: Member[] = [
  {
    id: 'one', name: 'Asha', goal: 4000,
    steps: { '2023-12-31': 9000, '2024-01-01': 4000, '2024-01-07': 0, '2024-01-08': 500 },
  },
  { id: 'two', name: 'Sam', goal: 7000, steps: { '2024-01-01': 6000 } },
  { id: 'three', name: 'Dev', goal: 6000, steps: {} },
]

test('weeks start on Monday, even when Sunday is in a new year', () => {
  const week = report([], '2025-01-05', 'Week')
  expect(week).toMatchObject({
    start: '2024-12-30', end: '2025-01-05', title: 'Dec 30, 2024 – Jan 5, 2025',
    count: 0, avg: 0, total: 0, km: 0, rate: 0, rows: [],
  })
  expect(week.points.map(p => p.name)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])
  expect(bounds('2025-01-05', 'Week', 1)).toEqual({ start: '2025-01-06', end: '2025-01-12' })
})

test('team metrics count each logged person-day and use individual goals', () => {
  const week = report(members, '2024-01-01', 'Week')
  expect(week).toMatchObject({ total: 10000, km: 7.5, count: 3, avg: 3333, hits: 1, rate: 33 })
  expect(week.rows.map(row => row.member.id)).toEqual(['two', 'one', 'three'])
  expect(week.rows[0]).toMatchObject({ total: 6000, hits: 0, avg: 6000 })
  expect(week.rows[1]).toMatchObject({ total: 4000, hits: 1, avg: 2000, rate: 50 })
  expect(week.rows[2]).toMatchObject({ count: 0, total: 0 })
  expect(week.points[0]).toMatchObject({ total: 10000, count: 2, hits: 1, rate: 50 })
  expect(week.points[1]).toMatchObject({ total: 0, count: 0 })
  expect(week.points[6]).toMatchObject({ total: 0, count: 1 })
})

test('a person’s prior month includes leap day without spilling into March', () => {
  const member = {
    id: 'a', name: 'Asha', goal: 1000,
    steps: { '2024-02-29': 1000, '2024-03-01': 2000 },
  }
  const month = report([member], '2024-03-31', 'Month', -1)
  expect(month).toMatchObject({ title: 'February 2024', count: 1, total: 1000, rate: 100 })
  expect(month.points).toHaveLength(29)
  expect(month.points[28]).toMatchObject({ name: '29', total: 1000 })
  expect(bounds('2023-01-31', 'Month', 1).end).toBe('2023-02-28')
})

test('year view aggregates monthly and isolates the previous calendar year', () => {
  const year = report(members, '2024-04-15', 'Year')
  expect(year.points).toHaveLength(12)
  expect(year.points[0]).toMatchObject({ name: 'Jan', total: 10500, count: 4 })
  expect(year).toMatchObject({ total: 10500, title: '2024', hits: 1 })
  const prior = report(members, '2024-04-15', 'Year', -1)
  expect(prior).toMatchObject({ total: 9000, title: '2023', count: 1 })
  expect(prior.points[11]).toMatchObject({ name: 'Dec', total: 9000 })
})

test('formats a week within a single month without a duplicate month label', () => {
  expect(report([], '2026-12-27', 'Week').title).toBe('Dec 21 – 27, 2026')
})

test('day view shows only the selected day and navigates across years', () => {
  const day = report(members, '2024-01-01', 'Day')
  expect(day).toMatchObject({ total: 10000, count: 2, title: 'Mon, Jan 1, 2024' })
  expect(day.points).toHaveLength(1)
  expect(report(members, '2024-01-01', 'Day', -1)).toMatchObject({ total: 9000, start: '2023-12-31' })
})
