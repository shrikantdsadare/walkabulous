import { Pool } from 'pg'

export function required(name: string) {
  const value = process.env[name]
  if (!value?.trim()) throw new Error('Missing ' + name)
  return value
}

export function connectDatabase() {
  const url = new URL(required('DATABASE_URL'))
  if (!['postgresql:', 'postgres:'].includes(url.protocol) || !url.hostname ||
    url.search || url.hash || url.pathname.length < 2) {
    throw new Error('Expected a PostgreSQL URL without query parameters')
  }
  const host = url.hostname
  const pool = new Pool({
    host, port: Number(url.port || 5432),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)),
    ssl: host === '127.0.0.1' ? false : { rejectUnauthorized: true },
    connectionTimeoutMillis: 5000,
  })
  pool.on('error', () => console.error('Database connection lost'))
  return pool
}
