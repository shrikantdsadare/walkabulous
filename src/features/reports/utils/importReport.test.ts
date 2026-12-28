import { expect, test } from 'vitest'
import { prepareImport } from './importReport'

const team = {
  id: 'walkers',
  name: 'Walkers',
  members: [
    { id: 'a', name: 'Maya Rao', goal: 8500, steps: { '2026-01-31': 45, '2026-02-01': 12 } },
  ],
}

const headers = 'First Name,Last Name, Daily Step Goal,Total Steps,2026-01-31,2026-02-01,2026-02-02'

test('matches normalized names and preserves existing goals, blank days and original team data', () => {
  const result = prepareImport(`\ufeff${headers}\r\n MAYA,rao ,9000,345,,0,51\r\n`, team)
  expect(result.team.members).toEqual([{
    id: 'a',
    name: 'Maya Rao',
    goal: 8500,
    steps: { '2026-01-31': 45, '2026-02-01': 0, '2026-02-02': 51 },
  }])
  expect(result.matches).toEqual([{ name: 'Maya Rao', isNew: false, total: 51 }])
  expect(result.changed).toBe(1)
  expect(result.start).toBe('2026-02-01')
  expect(result.day).toBe('2026-02-02')
  expect(team.members[0]?.steps['2026-02-01']).toBe(12)
})

test('handles quoted fields, skips rows without values and reimports idempotently', () => {
  const csv = `${headers}\n"Lee, Jr",Lin,8100,12,12,,\nNo,Data,,,,,`
  const result = prepareImport(csv, team)
  expect(result.day).toBe('2026-01-31')
  expect(result.team.members).toHaveLength(2)
  expect(result.skipped).toBe(1)
  expect(result.team.members[1]).toMatchObject({ name: 'Lee, Jr Lin', goal: 8100 })
  const repeated = prepareImport(csv, result.team)
  expect(repeated.team).toEqual(result.team)
  expect(repeated.changed).toBe(0)
})

test('uses the selected team, including when a member name appears on another team', () => {
  const other = { id: 'b', name: 'Group B', members: [] }
  const result = prepareImport('2026-05-31,First Name,2026-05-29\n123,Maya Rao,7', other)
  expect(result.team.id).toBe('b')
  expect(result.team.members[0]).toMatchObject({ name: 'Maya Rao', goal: 10000 })
  expect(result.matches[0]?.isNew).toBe(true)
  expect(result.day).toBe('2026-05-31')
  expect(result.start).toBe('2026-05-29')
})

test.each([
  ['First Name,Total Steps\nMe,3', /YYYY-MM-DD/],
  ['First Name,2026-04-31,2026-04-30\nA,1,2', /calendar/],
  ['First Name,2026-04-30,2026-04-30\nA,1,2', /Duplicate column/],
  ['First Name,2026-04-30\nA,2\n a ,3', /Duplicate name/],
  ['First Name,2026-04-30\n,7', /needs a name/],
  ['First Name,2026-04-30\nA,', /No daily/],
  ['First Name,2026-04-30\nA,1,2', /wrong number/],
  ['First Name,2026-04-30\n"Open,2', /quotation/],
])('rejects malformed reports without changing the team', (csv, error) => {
  const original = structuredClone(team)
  expect(() => prepareImport(csv, team)).toThrow(error)
  expect(team).toEqual(original)
})

test.each(['-1', '2.1', '1e2', 'NaN', '1000000'])('rejects invalid step value %s', value => {
  expect(() => prepareImport(`First Name,2026-04-30\nA,${value}`, team)).toThrow(/whole number/)
})

test('rejects reports that exceed the row preview instead of silently truncating them', () => {
  const rows = Array.from({ length: 1002 }, (_, i) => `Person ${i},0`)
  expect(() => prepareImport(['First Name,2026-04-30', ...rows].join('\n'), team)).toThrow(/Split/)
})

test('does not lose people when blank lines consume the parser preview limit', () => {
  const rows = Array.from({ length: 1001 }, (_, i) => `Person ${i},0`)
  expect(() => prepareImport(['First Name,2026-04-30', '', ...rows].join('\n'), team)).toThrow(/Split/)
})

test('rejects dates before the supported calendar', () => {
  expect(() => prepareImport('First Name,0000-01-01\nSam,10', team)).toThrow(/YYYY-MM-DD/)
})
