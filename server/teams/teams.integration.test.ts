import { digest } from '../auth/session.ts'
// @vitest-environment node
import { afterAll, beforeAll, expect, test } from 'vitest'
import type { Team as TeamData } from '../../src/shared/types.ts'
import { login, setup } from '../test/setup.ts'

type Fixture = Awaited<ReturnType<typeof setup>>
type Team = TeamData & { revision: number }

const teams = '/api/v1/teams'
const walker = { name: 'Dev Rao', goal: 7500 }
let fixture: Fixture
let owner: string
let other: string

beforeAll(async () => {
  fixture = await setup()
  owner = await login(fixture.app, 'rosterowner')
  other = await login(fixture.app, 'rosterother')
})

afterAll(async () => {
  await fixture?.close()
})

function request(cookie: string, method: 'GET' | 'POST' | 'PATCH', url: string, payload?: object) {
  return fixture.app.inject({
    method,
    url,
    headers: {
      ...(cookie ? { cookie } : {}),
      origin: 'http://127.0.0.1:3100',
      'x-walk-pack': '1',
      'x-session-tag': digest('tab:' + cookie.split('=')[1]),
    },
    payload,
  })
}

async function write(method: 'POST' | 'PATCH', url: string, payload: object) {
  const response = await request(owner, method, url, payload)
  expect([200, 201]).toContain(response.statusCode)
  return response.json<Team>()
}

async function read(id: string) {
  const response = await request(owner, 'GET', teams + '/' + id)
  expect(response.statusCode).toBe(200)
  return response.json<Team>()
}

test('team and walker edits retain their IDs, advance revisions and persist across reads', async () => {
  const created = await write('POST', teams, { name: 'Sunrise' })
  expect(created).toMatchObject({
    id: expect.any(String), name: 'Sunrise', revision: expect.any(Number), members: [],
  })
  const url = teams + '/' + created.id
  const renamed = await write('PATCH', url, { name: 'Sunset', revision: created.revision })
  expect(renamed).toMatchObject({ id: created.id, name: 'Sunset', revision: created.revision + 1 })
  const added = await write('POST', url + '/walkers', { ...walker, revision: renamed.revision })
  expect(added.revision).toBe(renamed.revision + 1)
  expect(added.members).toMatchObject([{ ...walker, id: expect.any(String), steps: {} }])

  const id = added.members[0]!.id
  const changes = { name: 'Dev K Rao', goal: 9500 }
  const updated = await write('PATCH', url + '/walkers/' + id, { ...changes, revision: added.revision })
  expect(updated).toMatchObject({
    id: created.id, name: 'Sunset', revision: added.revision + 1,
    members: [{ ...changes, id, steps: {} }],
  })
  expect(await read(created.id)).toEqual(updated)
  const listing = await request(owner, 'GET', teams)
  expect(listing.statusCode).toBe(200)
  expect(listing.json().teams).toContainEqual(updated)
})

test('anonymous requests need authentication and another account cannot see or modify a team', async () => {
  const team = await write('POST', teams, { name: 'Seaside' })
  const url = teams + '/' + team.id
  const added = await write('POST', url + '/walkers', { ...walker, revision: team.revision })
  const revision = added.revision
  const memberUrl = url + '/walkers/' + added.members[0]!.id

  expect((await request('', 'GET', teams)).statusCode).toBe(401)
  expect((await request('', 'POST', teams, { name: 'Unsigned' })).statusCode).toBe(401)
  const own = await request(other, 'POST', teams, { name: team.name })
  expect([200, 201]).toContain(own.statusCode)
  expect(own.json().id).not.toBe(team.id)
  const listing = await request(other, 'GET', teams)
  expect(listing.statusCode).toBe(200)
  expect(listing.json().teams).toEqual([own.json()])
  for (const [cookie, status] of [['', 401], [other, 404]] as const) {
    expect((await request(cookie, 'GET', url)).statusCode).toBe(status)
    const rename = await request(cookie, 'PATCH', url, { name: 'Changed', revision })
    expect(rename.statusCode).toBe(status)
    const add = await request(cookie, 'POST', url + '/walkers', { ...walker, name: 'Pat', revision })
    expect(add.statusCode).toBe(status)
    const edit = await request(cookie, 'PATCH', memberUrl, { ...walker, goal: 1, revision })
    expect(edit.statusCode).toBe(status)
  }
  expect(await read(team.id)).toEqual(added)
})

test('walker identifiers cannot cross team boundaries even with access to both teams', async () => {
  const one = await write('POST', teams, { name: 'East' })
  const two = await write('POST', teams, { name: 'West' })
  const added = await write('POST', teams + '/' + one.id + '/walkers', { ...walker, revision: one.revision })
  const url = teams + '/' + two.id + '/walkers/' + added.members[0]!.id
  const edit = await request(owner, 'PATCH', url, { ...walker, goal: 100, revision: two.revision })
  expect(edit.statusCode).toBe(404)
  expect(await read(one.id)).toEqual(added)
  expect(await read(two.id)).toEqual(two)
})

test('invalid inputs are rejected without changing the team revision', async () => {
  expect((await request(owner, 'POST', teams, { name: '   ' })).statusCode).toBe(422)
  const team = await write('POST', teams, { name: 'Forest' })
  const url = teams + '/' + team.id + '/walkers'
  expect((await request(owner, 'POST', url, walker)).statusCode).toBe(422)
  for (const invalid of [{ name: '  ' }, { goal: 0 }, { goal: 1.5 }, { goal: 1000000 }]) {
    const response = await request(owner, 'POST', url, { ...walker, ...invalid, revision: team.revision })
    expect(response.statusCode).toBe(422)
  }
  expect(await read(team.id)).toEqual(team)
})

test('concurrent equivalent team names are unique per owner', async () => {
  const attempts = await Promise.all(['North Hills', 'north   HILLS'].map(name =>
    request(owner, 'POST', teams, { name }),
  ))
  expect(attempts.filter(response => response.statusCode === 409)).toHaveLength(1)
  expect(attempts.filter(response => [200, 201].includes(response.statusCode))).toHaveLength(1)
})

test('normalized duplicate walker names fail on both add and rename without a partial edit', async () => {
  const team = await write('POST', teams, { name: 'Orchard' })
  const url = teams + '/' + team.id + '/walkers'
  const first = await write('POST', url, { ...walker, revision: team.revision })
  const duplicate = { name: 'dev RAO', goal: 8800 }
  const response = await request(owner, 'POST', url, { ...duplicate, revision: first.revision })
  expect(response.statusCode).toBe(409)
  const second = await write('POST', url, { name: 'Bea', goal: 5000, revision: first.revision })
  const id = second.members.find(member => member.name === 'Bea')!.id
  const rename = await request(owner, 'PATCH', url + '/' + id, { ...duplicate, revision: second.revision })
  expect(rename.statusCode).toBe(409)
  expect(await read(team.id)).toEqual(second)
})

test('only one concurrent writer succeeds at a given team revision', async () => {
  const team = await write('POST', teams, { name: 'Park' })
  const url = teams + '/' + team.id
  const responses = await Promise.all(['Ann', 'Bob'].map(name =>
    request(owner, 'POST', url + '/walkers', { ...walker, name, revision: team.revision }),
  ))
  expect(responses.filter(r => r.statusCode === 412)).toHaveLength(1)
  const winner = responses.find(r => [200, 201].includes(r.statusCode))
  expect(winner).toBeDefined()
  const saved = await read(team.id)
  expect(saved).toEqual(winner!.json())
  expect(saved.revision).toBe(team.revision + 1)
  expect(saved.members).toHaveLength(1)
  const stale = await request(owner, 'PATCH', url, { name: 'Old draft', revision: team.revision })
  expect(stale.statusCode).toBe(412)
  expect(await read(team.id)).toEqual(saved)
})

test('a form from a previous session cannot create a team under a different login', async () => {
  const response = await fixture.app.inject({
    method: 'POST', url: teams, payload: { name: 'Wrong account' },
    headers: {
      cookie: other, origin: 'http://127.0.0.1:3100', 'x-walk-pack': '1',
      'x-session-tag': digest('tab:' + owner.split('=')[1]),
    },
  })
  expect(response.statusCode).toBe(401)
  expect((await request(other, 'GET', teams)).body).not.toContain('Wrong account')
})
