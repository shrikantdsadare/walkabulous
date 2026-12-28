import { afterEach, expect, test } from 'vitest'
import { demo } from '../utils/teams'
import { key } from './localTeams'
import { parts, readLocalTeams } from './migration'

afterEach(() => localStorage.clear())

test('no browser snapshot or a sample-only snapshot offers nothing to copy', () => {
  expect(readLocalTeams()).toEqual([])
  localStorage.setItem(key, JSON.stringify({ active: 'demo', teams: [demo()] }))
  expect(readLocalTeams()).toEqual([])
})

test('restores local teams including zeroes and isolates user additions from synthetic history', () => {
  const member = { id: crypto.randomUUID(), name: 'Taylor', steps: { '2024-01-01': 0 }, goal: 9876 }
  const sample = demo()
  sample.members[0]!.name = 'Renamed sample'
  sample.members.push(member)
  const team = { id: 'team', name: 'Club', members: [{ ...member, steps: {} }] }
  const original = JSON.stringify({ active: 'team', teams: [sample, team] })
  localStorage.setItem(key, original)
  const restored = readLocalTeams()
  expect(restored[0]?.members).toEqual([member])
  expect(restored[1]).toEqual(team)
  restored[0]!.members[0]!.goal = 1
  expect(localStorage.getItem(key)).toBe(original)
  expect(readLocalTeams()[0]?.members[0]?.goal).toBe(9876)
})

test('unreadable data is preserved for recovery', () => {
  localStorage.setItem(key, '{')
  expect(readLocalTeams).toThrow('Cannot read')
  expect(localStorage.getItem(key)).toBe('{')
})

test('oversized local teams are offered in non-overlapping parts', () => {
  const members = Array.from({ length: 1001 }, (_, i) => ({
    name: 'Walker ' + i, id: String(i), goal: 8000, steps: {},
  }))
  const team = { id: 'club', name: 'Club', members }
  const batches = parts(team)
  expect(batches.map(batch => batch.members.length)).toEqual([1000, 1])
  expect(batches.flatMap(batch => batch.members)).toEqual(members)
  expect(parts({ ...team, members: [] })).toEqual([])
  members[1000]!.name = ' walker  0 '
  expect(() => parts(team)).toThrow('duplicate')
})
