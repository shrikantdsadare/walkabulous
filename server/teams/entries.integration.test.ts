import { afterAll, beforeAll, expect, test } from 'vitest'
import type { Team } from '../../src/shared/types.ts'
import { login, origin, setup } from '../test/setup.ts'

type Snapshot = Team & { revision: number }
type Headers = Record<string, string>
const base = '/api/v1/teams'
const anonymous = { origin, 'x-walk-pack': '1' }
let fixture: Awaited<ReturnType<typeof setup>>
let owner: Headers
let other: Headers

async function account(name: string) {
  const cookie = await login(fixture.app, name)
  const session = await fixture.app.inject({ url: '/api/v1/session', headers: { cookie } })
  const { sessionTag } = session.json<{ sessionTag: string }>()
  return { ...anonymous, cookie, 'x-session-tag': sessionTag }
}

beforeAll(async () => {
  fixture = await setup()
  owner = await account('stepowner')
  other = await account('stepother')
})

afterAll(async () => {
  await fixture?.close()
})

async function create(url: string, payload: object) {
  const response = await fixture.app.inject({ url, headers: owner, method: 'POST', payload })
  expect(response.statusCode).toBe(201)
  return response.json<Snapshot>()
}

async function roster(name: string) {
  const team = await create(base, { name })
  const url = base + '/' + team.id + '/walkers'
  const first = await create(url, { revision: team.revision, name: 'Ari', goal: 6000 })
  const current = await create(url, { revision: first.revision, name: 'Sam', goal: 7000 })
  return {
    team: current,
    ari: current.members.find(m => m.name === 'Ari')!.id,
    sam: current.members.find(m => m.name === 'Sam')!.id,
  }
}

function patch(team: Snapshot, route: 'entries' | 'goals', changes: object, headers = owner) {
  return fixture.app.inject({
    method: 'PATCH', url: base + '/' + team.id + '/' + route,
    headers, payload: { revision: team.revision, ...changes },
  })
}

async function update(team: Snapshot, route: 'entries' | 'goals', changes: object) {
  const response = await patch(team, route, changes)
  expect(response.statusCode).toBe(200)
  const saved = response.json<Snapshot>()
  expect(saved).toMatchObject({ id: team.id, revision: team.revision + 1 })
  return saved
}

async function verifySnapshot(expected: Snapshot) {
  const detail = await fixture.app.inject({ url: base + '/' + expected.id, headers: owner })
  expect(detail.statusCode).toBe(200)
  expect(detail.json()).toEqual(expected)
  const list = await fixture.app.inject({ url: base, headers: owner })
  expect(list.statusCode).toBe(200)
  expect(list.json().teams).toContainEqual(expected)
}

test('dated entries survive reads and roster edits, while null clears only the chosen day', async () => {
  const { team, ari, sam } = await roster('Trails')
  const logged = await update(team, 'entries', { entries: [
    { walkerId: ari, date: '2024-02-29', steps: 0 },
    { walkerId: sam, date: '2024-02-29', steps: 999999 },
    { walkerId: ari, date: '2024-03-01', steps: 1200 },
  ] })
  expect(logged.members.find(m => m.id === ari)?.steps).toEqual({ '2024-02-29': 0, '2024-03-01': 1200 })
  expect(logged.members.find(m => m.id === sam)?.steps).toEqual({ '2024-02-29': 999999 })
  await verifySnapshot(logged)

  const edited = await update(logged, 'entries', { entries: [
    { walkerId: ari, date: '2024-03-01', steps: null },
    { walkerId: sam, date: '2024-02-29', steps: 8000 },
  ] })
  expect(edited.members.find(m => m.id === ari)?.steps).toEqual({ '2024-02-29': 0 })
  expect(edited.members.find(m => m.id === sam)?.steps).toEqual({ '2024-02-29': 8000 })
  const expanded = await create(base + '/' + team.id + '/walkers',
    { revision: edited.revision, name: 'Chris', goal: 5000 })
  expect(expanded.members).toEqual(expect.arrayContaining(edited.members))
  await verifySnapshot(expanded)
})

test('individual and team goals preserve recorded counts and only affect current walkers', async () => {
  const { team, ari, sam } = await roster('Parks')
  const entry = { walkerId: ari, date: '2026-01-02', steps: 7000 }
  const logged = await update(team, 'entries', { entries: [entry] })
  const one = await update(logged, 'goals', { walkerId: ari, goal: 1 })
  expect(one.members.find(m => m.id === ari)?.goal).toBe(1)
  expect(one.members.find(m => m.id === sam)?.goal).toBe(7000)
  const all = await update(one, 'goals', { walkerId: null, goal: 999999 })
  expect(all.members.map(m => m.goal)).toEqual([999999, 999999])
  expect(all.members.find(m => m.id === ari)?.steps).toEqual({ [entry.date]: entry.steps })
  await verifySnapshot(all)
  const expanded = await create(base + '/' + team.id + '/walkers',
    { revision: all.revision, name: 'Lee', goal: 2000 })
  expect(expanded.members.find(m => m.name === 'Lee')?.goal).toBe(2000)
})

test('team membership is required for both edits and saved entries stay private', async () => {
  const { team, ari } = await roster('Lakes')
  const changes = { entries: [{ walkerId: ari, date: '2026-01-01', steps: 555 }] }
  const logged = await update(team, 'entries', changes)
  for (const [headers, status] of [[anonymous, 401], [other, 404]] as const) {
    expect((await patch(logged, 'entries', changes, headers)).statusCode).toBe(status)
    expect((await patch(logged, 'goals', { walkerId: null, goal: 2 }, headers)).statusCode).toBe(status)
  }
  const list = await fixture.app.inject({ url: base, headers: other })
  expect(list.statusCode).toBe(200)
  expect(list.json().teams).toEqual([])
  await verifySnapshot(logged)
})

test('a walker from another owned team rejects the whole edit, including earlier rows', async () => {
  const { team, ari } = await roster('North')
  const south = await roster('South')
  const entries = [ari, south.ari].map(walkerId => ({ walkerId, date: '2026-02-02', steps: 450 }))
  expect((await patch(team, 'entries', { entries })).statusCode).toBe(404)
  expect((await patch(team, 'goals', { walkerId: south.ari, goal: 10 })).statusCode).toBe(404)
  await verifySnapshot(team)
  await verifySnapshot(south.team)
})

test('malformed dates, duplicate days and invalid quantities do not partially apply', async () => {
  const { team, ari } = await roster('Bridges')
  const valid = { walkerId: ari, date: '2025-01-01', steps: 400 }
  const second = { ...valid, date: '2025-02-28' }
  const invalid = [
    { ...valid, steps: 300 },
    ...['2025-02-29', '2026-04-31', '0000-01-01', '2025-1-2', '2025-02-28T00:00:00Z'].map(date => ({ ...second, date })),
    ...[-1, 1.5, 1000000, '100'].map(steps => ({ ...second, steps })),
  ]
  expect((await patch(team, 'entries', { entries: [] })).statusCode).toBe(422)
  for (const row of invalid) {
    expect((await patch(team, 'entries', { entries: [valid, row] })).statusCode).toBe(422)
  }
  for (const goal of [0, 1.25, 1000000, '100']) {
    expect((await patch(team, 'goals', { walkerId: null, goal })).statusCode).toBe(422)
  }
  expect((await patch(team, 'goals', { goal: 3000 })).statusCode).toBe(422)
  await verifySnapshot(team)
})

test('entry batches accept 1000 unique dates and reject 1001 without writes', async () => {
  const { team, ari } = await roster('Valleys')
  const entries = Array.from({ length: 1001 }, (_, i) => ({
    walkerId: ari, date: new Date(Date.UTC(2022, 0, i + 1)).toISOString().slice(0, 10), steps: i,
  }))
  expect((await patch(team, 'entries', { entries })).statusCode).toBe(422)
  const accepted = entries.slice(0, 1000)
  const saved = await update(team, 'entries', { entries: accepted })
  expect(saved.members.find(m => m.id === ari)?.steps).toEqual(
    Object.fromEntries(accepted.map(row => [row.date, row.steps])),
  )
  await verifySnapshot(saved)
})

test('entry and goal edits share the team revision and reject stale changes', async () => {
  const { team, ari } = await roster('Hills')
  const entries = [{ walkerId: ari, date: '2026-04-01', steps: 7777 }]
  const goals = { walkerId: ari, goal: 7777 }
  const logged = await update(team, 'entries', { entries })
  expect((await patch(team, 'goals', goals)).statusCode).toBe(412)
  const changed = await update(logged, 'goals', goals)
  const stale = await patch(logged, 'entries', { entries: [{ ...entries[0], steps: null }] })
  expect(stale.statusCode).toBe(412)
  await verifySnapshot(changed)
})
