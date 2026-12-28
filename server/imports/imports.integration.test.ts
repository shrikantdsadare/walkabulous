import { afterAll, beforeAll, expect, test } from 'vitest'
import type { ImportInput, ImportPreview, ImportResult } from '../../src/shared/imports.ts'
import { login, origin, setup } from '../test/setup.ts'

type Snapshot = ImportResult['team']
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
  owner = await account('importer')
  other = await account('otherimporter')
})

afterAll(async () => {
  await fixture?.close()
})

function request(url: string, payload: object, headers = owner, method: 'POST' | 'PATCH' = 'POST') {
  return fixture.app.inject({ url, payload, headers, method })
}

async function create(name: string) {
  const response = await request(base, { name })
  expect(response.statusCode).toBe(201)
  return response.json<Snapshot>()
}

async function read(team: Snapshot) {
  const response = await fixture.app.inject({ url: base + '/' + team.id, headers: owner })
  expect(response.statusCode).toBe(200)
  return response.json<Snapshot>()
}

function sample(team: Snapshot): ImportInput {
  return {
    revision: team.revision, source: 'csv',
    rows: [{ name: 'Ari Rao', goal: 9000, steps: { '2024-02-29': 1234 } }],
  }
}

function preview(team: Snapshot, input: object, headers = owner) {
  return request(base + '/' + team.id + '/imports/preview', input, headers)
}

function commit(team: Snapshot, input: object, token: string, headers = owner) {
  return request(base + '/' + team.id + '/imports/commit', { ...input, token }, headers)
}

async function plan(team: Snapshot, input: ImportInput) {
  const response = await preview(team, input)
  expect(response.statusCode).toBe(200)
  const result = response.json<ImportPreview>()
  expect(result.token).toMatch(/^[A-Za-z0-9_-]{43}$/)
  return result
}

async function apply(team: Snapshot, input: ImportInput, token: string) {
  const response = await commit(team, input, token)
  expect(response.statusCode).toBe(200)
  return response.json<ImportResult>()
}

test('preview matches names and shows manual overwrites without changing the team', async () => {
  const empty = await create('Meadows')
  const url = base + '/' + empty.id
  const roster = await request(url + '/walkers', { revision: empty.revision, name: 'Ari Rao', goal: 7500 })
  expect(roster.statusCode).toBe(201)
  const team = roster.json<Snapshot>()
  const walkerId = team.members[0]!.id
  const manual = await request(url + '/entries', {
    revision: team.revision,
    entries: [
      { walkerId, date: '2024-02-28', steps: 4000 },
      { walkerId, date: '2024-02-29', steps: 6100 },
      { walkerId, date: '2024-03-01', steps: 8000 },
    ],
  }, owner, 'PATCH')
  expect(manual.statusCode).toBe(200)
  const before = manual.json<Snapshot>()
  const input: ImportInput = {
    source: 'csv', revision: before.revision,
    rows: [
      { name: 'ARI rao', goal: 10000, steps: { '2024-02-29': 0, '2024-03-01': 8000 } },
      { name: 'Jo', goal: 6500, steps: { '2024-03-01': 9000 } },
    ],
  }
  const planned = await plan(before, input)
  expect(planned.summary).toEqual({ added: 1, matched: 1, inserted: 1, replaced: 1, unchanged: 1, total: 17000 })
  expect(planned.matches.find(row => row.walkerId === walkerId)).toMatchObject({
    goal: 7500, changes: [{ date: '2024-02-29', before: 6100, after: 0 }],
  })
  expect(planned.matches.find(row => row.name === 'Jo')).toMatchObject({ walkerId: null, goal: 6500 })
  expect(await read(before)).toEqual(before)
  const saved = await apply(before, input, planned.token)
  expect(saved.receipt).toEqual({ ...planned.summary, revision: before.revision + 1 })
  expect(saved.team.members).toHaveLength(2)
  expect(saved.team.members.find(member => member.id === walkerId)).toEqual({
    id: walkerId, name: 'Ari Rao', goal: 7500, steps: { '2024-02-28': 4000, '2024-02-29': 0, '2024-03-01': 8000 },
  })
  expect(saved.team.members.find(m => m.name === 'Jo')).toMatchObject({ goal: 6500, steps: { '2024-03-01': 9000 } })
  expect(await read(before)).toEqual(saved.team)
  const rows = await fixture.pool.query('SELECT source FROM daily_entries WHERE walker_id=$1 ORDER BY day', [walkerId])
  expect(rows.rows.map(r => r.source)).toEqual(['manual', 'import', 'manual'])
})

test('concurrent duplicates commit once and later retries return the original receipt with fresh data', async () => {
  const team = await create('Hills')
  const input = sample(team)
  const { token } = await plan(team, input)
  const [first, duplicate] = await Promise.all([apply(team, input, token), apply(team, input, token)])
  expect(duplicate).toEqual(first)
  expect(first.team.revision).toBe(team.revision + 1)
  expect(first.team.members).toHaveLength(1)

  const repeated = sample(first.team)
  const next = await plan(first.team, repeated)
  expect(next.summary).toMatchObject({ inserted: 0, replaced: 0, unchanged: 1 })
  const noop = await apply(first.team, repeated, next.token)
  expect(noop.team).toEqual(first.team)
  expect(noop.receipt.revision).toBe(first.team.revision)

  const edit = await request(base + '/' + team.id + '/entries', {
    revision: first.team.revision,
    entries: [{ walkerId: first.team.members[0]!.id, date: '2024-02-29', steps: 111 }],
  }, owner, 'PATCH')
  expect(edit.statusCode).toBe(200)
  const retry = await apply(team, input, token)
  expect(retry.receipt).toEqual(first.receipt)
  expect(retry.team).toEqual(edit.json())
  expect((await commit(team, { ...input, source: 'local' }, token)).statusCode).toBe(409)
  expect(await read(team)).toEqual(edit.json())
})

test('different previews for one revision cannot both commit', async () => {
  const team = await create('Valley')
  const input = sample(team)
  const a = await plan(team, input)
  const b = await plan(team, input)
  expect(a.token).not.toBe(b.token)
  const results = await Promise.all([a, b].map(({ token }) => commit(team, input, token)))
  expect(results.map(response => response.statusCode).sort()).toEqual([200, 412])
  expect((await preview(team, input)).statusCode).toBe(412)
  expect((await read(team)).revision).toBe(team.revision + 1)
})

test('preview and commit require ownership, including retries and same-owner team mismatches', async () => {
  const team = await create('Parks')
  const sibling = await create('Lakes')
  const input = sample(team)
  const { token } = await plan(team, input)
  for (const [headers, status] of [[anonymous, 401], [other, 404]] as const) {
    expect((await preview(team, input, headers)).statusCode).toBe(status)
    expect((await commit(team, input, token, headers)).statusCode).toBe(status)
  }
  expect((await commit(sibling, input, token)).statusCode).toBe(409)
  expect(await read(sibling)).toEqual(sibling)
  const saved = await apply(team, input, token)
  expect((await commit(team, input, token, other)).statusCode).toBe(404)
  expect(await read(team)).toEqual(saved.team)
})

test('unknown, modified and expired operations are rejected without a write', async () => {
  const team = await create('River')
  const input = sample(team)
  const { token } = await plan(team, input)
  expect((await commit(team, input, 'x'.repeat(43))).statusCode).toBe(409)
  const changed = { ...input, rows: [{ ...input.rows[0], goal: 2 }] }
  expect((await commit(team, changed, token)).statusCode).toBe(409)
  expect((await commit(team, { ...input, source: 'local' }, token)).statusCode).toBe(409)
  await fixture.pool.query("UPDATE import_receipts SET expires_at=now()-interval '1 minute' WHERE team_id=$1", [team.id])
  expect((await commit(team, input, token)).statusCode).toBe(409)
  expect(await read(team)).toEqual(team)
})

test('both endpoints validate rows, and only local migration accepts walkers with no entries', async () => {
  const team = await create('Shore')
  const input = sample(team)
  const { token } = await plan(team, input)
  const walker = input.rows[0]!
  const empty = { ...walker, steps: {} }
  for (const rows of [
    [], [empty], [walker, { ...walker, name: 'ari RAO' }],
    [{ ...walker, steps: { '2023-02-29': 100 } }],
    ...[-1, 1.5, 1000000, null, '23'].map(value => [{ ...walker, steps: { '2024-03-01': value } }]),
  ]) {
    const invalid = { ...input, rows }
    expect((await preview(team, invalid)).statusCode).toBe(422)
    expect((await commit(team, invalid, token)).statusCode).toBe(422)
  }
  expect(await read(team)).toEqual(team)
  const migration: ImportInput = { ...input, source: 'local', rows: [empty] }
  const local = await plan(team, migration)
  const saved = await apply(team, migration, local.token)
  expect(saved.team.members).toMatchObject([empty])
  expect(saved.team.revision).toBe(team.revision + 1)
})

test('a receipt write failure rolls back walkers, entries and revision, allowing retry', async () => {
  const team = await create('Woods')
  const input = sample(team)
  const { token } = await plan(team, input)
  // This test runs in its own disposable Postgres cluster. Fail the final receipt write.
  await fixture.pool.query('ALTER TABLE import_receipts ADD CONSTRAINT test_pending CHECK (receipt IS NULL) NOT VALID')
  try {
    expect((await commit(team, input, token)).statusCode).toBe(500)
    expect(await read(team)).toEqual(team)
  } finally {
    await fixture.pool.query('ALTER TABLE import_receipts DROP CONSTRAINT test_pending')
  }
  const saved = await apply(team, input, token)
  expect(saved.team.revision).toBe(team.revision + 1)
  expect(saved.team.members).toMatchObject(input.rows)
})
