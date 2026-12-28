import { readFile, readdir } from 'node:fs/promises'
import type { Pool } from 'pg'

export async function migrate(pool: Pool) {
  const folder = new URL('./migrations/', import.meta.url)
  const files = (await readdir(folder)).filter(file => /^\d+_.*\.sql$/.test(file)).sort()
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query("SELECT pg_advisory_xact_lock(hashtext('walk-pack.migrations'))")
    await client.query('CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY)')
    for (const file of files) {
      const found = await client.query('SELECT 1 FROM migrations WHERE name = $1', [file])
      if (found.rowCount) continue
      await client.query(await readFile(new URL(file, folder), 'utf8'))
      await client.query('INSERT INTO migrations (name) VALUES ($1)', [file])
    }
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}
