import { afterAll, beforeAll, expect, test } from 'vitest'
import type { Team } from '../../src/shared/types.ts'
import { dashboardReports, periods } from '../../src/shared/utils/metrics.ts'
import { login, origin, setup } from '../test/setup.ts'

type Snapshot = Team & { revision: number }
let fixture: Awaited<ReturnType<typeof setup>>
let owner: string
let stranger: string
let team: Snapshot
let path: string
let first: string
const day = '2024-02-29'

async function request(url: string, cookie = owner, method: 'GET' | 'POST' | 'PATCH' = 'GET', payload?: object) {
  const session = await fixture.app.inject({ url: '/api/v1/session', headers: { cookie } })
  return fixture.app.inject({
    url, method, payload, headers: {
      cookie, origin, 'x-walk-pack': '1', 'x-session-tag': session.json().sessionTag ?? '',
    },
  })
}

async function save(url: string, payload: object, method: 'POST' | 'PATCH' = 'POST') {
  const result = await request(url, owner, method, payload)
  expect(result.statusCode).toBe(method === 'POST' ? 201 : 200)
  return result.json<Snapshot>()
}

beforeAll(async () => {
  fixture = await setup()
  owner = await login(fixture.app, 'report-owner')
  stranger = await login(fixture.app, 'other-owner')
  team = await save('/api/v1/teams', { name: 'Team A' })
  path = '/api/v1/teams/' + team.id
  for (const name of ['Sam', 'Dev']) {
    team = await save(path + '/walkers', { name, goal: 5000, revision: team.revision })
  }
  first = team.members[0]!.id
  team = await save(path + '/entries', {
    revision: team.revision,
    entries: [
      { walkerId: first, date: '2023-12-31', steps: 1876 },
      { walkerId: first, date: '2024-02-26', steps: 4500 },
      { walkerId: first, date: '2024-02-28', steps: 9000 },
      { walkerId: first, date: day, steps: 0 },
      { walkerId: team.members[1]!.id, date: day, steps: 15000 },
    ],
  }, 'PATCH')
})

afterAll(async () => { await fixture?.close() })

test.each(periods)('%s reports match the dashboard for the team and individual', async period => {
  for (const person of ['', first]) {
    const result = await request(path + '/report?day=' + day + '&period=' + period +
      (person ? '&walkerId=' + person : ''))
    expect(result.statusCode).toBe(200)
    const { data, previous, board } = dashboardReports(team.members, day, period, person)
    expect(result.json()).toEqual({
      revision: team.revision, current: data, previous, standings: board.rows,
    })
    expect(result.json().standings).toHaveLength(2)
    expect(result.json().current.rows[0].member).not.toHaveProperty('steps')
  }
})

test('misses are newest first, skip gaps and never offset deficits against surplus', async () => {
  const response = await request(path + '/walkers/' + first + '/misses?day=' + day + '&period=Week')
  expect(response.json()).toMatchObject({
    revision: team.revision, count: 3, hits: 1, misses: 2, shortfall: 5500,
    missedDays: [
      { date: day, steps: 0, shortfall: 5000 },
      { date: '2024-02-26', steps: 4500, shortfall: 500 },
    ],
  })
})

test('both endpoints require a session and ownership and reject unrelated walkers', async () => {
  const query = '?day=' + day + '&period=Day'
  for (const suffix of ['/report', '/walkers/' + first + '/misses']) {
    expect((await request(path + suffix + query, '')).statusCode).toBe(401)
    expect((await request(path + suffix + query, stranger)).statusCode).toBe(404)
  }
  expect((await request(path + '/report' + query + '&walkerId=' + team.id)).statusCode).toBe(404)
  expect((await request(path + '/walkers/' + team.id + '/misses' + query)).statusCode).toBe(404)
})

test('invalid calendar dates and periods fail validation', async () => {
  for (const query of ['day=2023-02-29&period=Day', 'day=0000-01-01&period=Year',
    'day=2024-01-01&period=Quarter', 'day=2024-01-01&period=Day&walkerId=bad']) {
    expect((await request(path + '/report?' + query)).statusCode).toBe(422)
  }
})

test('a new team goal immediately recalculates past results at the new revision', async () => {
  const updated = await save(path + '/goals', { revision: team.revision, walkerId: null, goal: 4000 }, 'PATCH')
  const response = await request(path + '/walkers/' + first + '/misses?day=' + day + '&period=Week')
  expect(response.json()).toMatchObject({ revision: updated.revision, hits: 2, misses: 1, shortfall: 4000 })
})

test('the supported calendar boundaries and uppercase UUIDs work on both routes', async () => {
  const id = first.toUpperCase()
  for (const day of ['0001-01-01', '9999-12-31']) {
    const query = '?day=' + day + '&period=Week'
    const summary = await request(path + '/report' + query + '&walkerId=' + id)
    expect(summary.statusCode).toBe(200)
    expect(summary.json().current.count).toBe(0)
    const details = await request(path + '/walkers/' + id + '/misses' + query)
    expect(details.statusCode).toBe(200)
    expect(details.json()).toMatchObject({ misses: 0, missedDays: [], shortfall: 0 })
  }
})
