import { expect, test } from 'vitest'
import { report } from './metrics'
import { ranks } from './ranks'

function walker(name: string, hits: number, misses: number) {
  const steps = Object.fromEntries(Array.from({ length: hits + misses }, (_, i) =>
    ['2025-01-' + String(i + 1).padStart(2, '0'), i < hits ? 100000 : 0]))
  return { name, id: name, goal: 7000, steps }
}

test('two misses and a million steps beat three misses and two million steps', () => {
  const members = [
    walker('Unreported', 0, 0), walker('Three', 20, 3), walker('Lower', 8, 2),
    walker('Two', 10, 2), walker('Tie', 10, 2), walker('Same total', 10, 3),
  ]
  const { rows } = report(members, '2025-01-01', 'Month')
  expect(rows.map(row => row.member.name)).toEqual(['Two', 'Tie', 'Lower', 'Three', 'Same total', 'Unreported'])
  expect(ranks(rows)).toEqual([1, 1, 3, 4, 5, '—'])
})

test('recorded zero ranks ahead of missing data', () => {
  const { rows } = report([walker('None', 0, 0), walker('Zero', 0, 1)], '2025-01-01', 'Day')
  expect(ranks(rows)).toEqual([1, '—'])
})
