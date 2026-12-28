import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { createServer } from 'node:net'
import { once } from 'node:events'
import EmbeddedPostgres from 'embedded-postgres'
import { Pool } from 'pg'
import { migrate } from '../migrate.ts'

const host = '127.0.0.1'

async function freePort() {
  const socket = createServer().listen(0, host)
  await once(socket, 'listening')
  const address = socket.address()
  await new Promise<void>(resolve => socket.close(() => resolve()))
  if (!address || typeof address === 'string') throw new Error('No local port available')
  return address.port
}

export async function database() {
  const port = await freePort()
  const user = 'postgres'
  const password = randomBytes(32).toString('hex')
  const cluster = new EmbeddedPostgres({
    databaseDir: await mkdtemp(join(tmpdir(), 'walkabulous-')),
    port, user, password, persistent: false, authMethod: 'scram-sha-256',
    postgresFlags: ['-h', host, '-k', ''],
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    autoRehydrateSymlinks: true,
    onLog: () => {},
  })
  await cluster.initialise()
  await cluster.start()
  const pool = new Pool({ host, port, user, password, database: 'postgres' })
  async function stop() {
    await pool.end()
    await cluster.stop()
  }
  try {
    await migrate(pool)
    return { pool, stop }
  } catch (error) {
    await stop()
    throw error
  }
}
