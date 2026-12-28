import { randomBytes, createHash } from 'node:crypto'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { Pool } from 'pg'

declare module 'fastify' {
  interface FastifyRequest { accountId: string, sessionTag: string }
}

export const token = () => randomBytes(32).toString('base64url')
export const digest = (value: string) => createHash('sha256').update(value).digest('hex')

export function sessionRoutes(app: FastifyInstance, pool: Pool, origin: string) {
  const secure = origin.startsWith('https:')
  const cookie = secure ? '__Host-wp-session' : 'wp-session'
  const options = { path: '/', secure, httpOnly: true, sameSite: 'lax' as const }

  app.decorateRequest('accountId', '')
  app.decorateRequest('sessionTag', '')
  app.addHook('onRequest', async (req, reply) => {
    reply.header('Cache-Control', 'no-store')
    if (req.method !== 'GET' && req.method !== 'HEAD' &&
      (req.headers.origin !== origin || req.headers['x-walk-pack'] !== '1')) {
      return reply.code(403).send({ error: 'Invalid request origin or header.' })
    }
    const session = req.cookies[cookie]
    if (session) {
      const result = await pool.query<{account_id: string}>(
        'SELECT account_id FROM sessions WHERE token_hash = $1 AND expires_at > now()', [digest(session)])
      req.accountId = result.rows[0]?.account_id ?? ''
      if (req.accountId) req.sessionTag = digest('tab:' + session)
    }
  })

  app.get('/api/v1/session', async req => req.accountId
    ? { signedIn: true, sessionTag: req.sessionTag }
    : { signedIn: false })
  app.post('/api/v1/logout', async (req, reply) => {
    if (req.accountId && req.headers['x-session-tag'] !== req.sessionTag) {
      return reply.code(401).send({ error: 'Session changed.' })
    }
    await pool.query('DELETE FROM sessions WHERE token_hash = $1', [digest(req.cookies[cookie] ?? '')])
    return reply.clearCookie(cookie, options).send({ signedIn: false })
  })

  return async (req: FastifyRequest, reply: FastifyReply, issuer: string, subject: string) => {
    const session = token()
    const previous = digest(req.cookies[cookie] ?? '')
    await pool.query(`
      WITH account AS (
        INSERT INTO accounts (issuer, subject) VALUES ($1, $2)
        ON CONFLICT (issuer, subject) DO UPDATE SET issuer = EXCLUDED.issuer
        RETURNING id
      ), expired AS (
        DELETE FROM sessions WHERE expires_at <= now() OR token_hash = $3
      )
      INSERT INTO sessions (token_hash, account_id, expires_at)
        SELECT $4, id, now() + interval '8 hours' FROM account
    `, [issuer, subject, previous, digest(session)])
    return reply.setCookie(cookie, session, { ...options, maxAge: 28800 }).redirect('/account')
  }
}

export type SignIn = ReturnType<typeof sessionRoutes>
