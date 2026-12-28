import { expect, test } from 'vitest'
import { login, origin, setup } from '../test/setup.ts'
import type { ImportResult } from '../../src/shared/imports.ts'

type Fixture = Awaited<ReturnType<typeof setup>>

async function authorize({ app }: Fixture) {
  const cookie = await login(app, 'restore-owner')
  const session = await app.inject({ url: '/api/v1/session', headers: { cookie } })
  return { cookie, origin, 'x-walk-pack': '1', 'x-session-tag': session.json().sessionTag }
}

// Test-only logical restore into a second, freshly migrated PostgreSQL cluster.
// Exclude sessions, pending authorizations and unconfirmed imports.
async function restore(source: Fixture, target: Fixture) {
  const tables = ['accounts', 'teams', 'team_access', 'walkers', 'daily_entries', 'import_receipts']
  for (const table of tables) {
    const filter = table === 'import_receipts' ? 'WHERE receipt IS NOT NULL' : ''
    const { rows } = await source.pool.query(
      `SELECT json_agg(record)::text AS data FROM ${table} AS record ${filter}`)
    await target.pool.query(
      `INSERT INTO ${table} SELECT * FROM json_populate_recordset(NULL::${table}, $1::json)`,
      [rows[0].data])
  }
}

test('restoring committed data recovers goals, entries and receipts without reviving sessions', async () => {
  const source = await setup()
  try {
    const headers = await authorize(source)
    const create = await source.app.inject({
      url: '/api/v1/teams', method: 'POST', headers, payload: { name: 'Recovery' },
    })
    const { id, revision } = create.json()
    const url = '/api/v1/teams/' + id + '/imports/'
    const input = {
      revision, source: 'local', rows: [
        { name: 'Asha', goal: 7100, steps: { '2024-02-28': 0, '2024-02-29': 8105 } },
        { name: 'Devi', goal: 6200, steps: {} },
      ],
    }
    const preview = await source.app.inject({ url: url + 'preview', method: 'POST', headers, payload: input })
    const payload = { ...input, token: preview.json().token }
    const commit = { url: url + 'commit', method: 'POST' as const, headers, payload }
    const saved = await source.app.inject(commit)
    expect(saved.statusCode).toBe(200)
    const original = saved.json<ImportResult>()
    expect(original.receipt).toMatchObject({ added: 2, inserted: 2, total: 8105 })
    const restored = await setup()
    try {
      await restore(source, restored)
      expect((await restored.app.inject(commit)).statusCode).toBe(401)
      const retry = await restored.app.inject({ ...commit, headers: await authorize(restored) })
      expect(retry.statusCode).toBe(200)
      expect(retry.json()).toEqual(original)
    } finally {
      await restored.close()
    }
  } finally {
    await source.close()
  }
}, 30000)
