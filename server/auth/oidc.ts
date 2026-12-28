import * as oidc from 'openid-client'
import type { FastifyInstance } from 'fastify'
import type { Pool } from 'pg'
import { digest, token, type SignIn } from './session.ts'

interface Attempt { state: string, nonce: string, verifier: string }

export function registerOidc(app: FastifyInstance, pool: Pool, origin: string,
  signIn: SignIn, config: oidc.Configuration) {
  const callback = origin + '/api/v1/callback'
  const name = '__Host-wp-login'
  const cookie = { path: '/', httpOnly: true, secure: true, sameSite: 'lax' as const }

  app.get('/api/v1/login', async (_req, reply) => {
    const verifier = oidc.randomPKCECodeVerifier()
    const state = oidc.randomState()
    const nonce = oidc.randomNonce()
    const id = token()
    const url = oidc.buildAuthorizationUrl(config, {
      scope: 'openid', redirect_uri: callback, state, nonce, response_type: 'code',
      code_challenge: await oidc.calculatePKCECodeChallenge(verifier), code_challenge_method: 'S256',
    })
    await pool.query('DELETE FROM login_attempts WHERE expires_at <= now()')
    await pool.query(`INSERT INTO login_attempts(token_hash, state, nonce, verifier, expires_at)
      VALUES ($1,$2,$3,$4, now() + interval '10 minutes')`, [digest(id), state, nonce, verifier])
    return reply.setCookie(name, id, { ...cookie, maxAge: 600 }).redirect(url.href)
  })

  app.get('/api/v1/callback', async (req, reply) => {
    const { rows } = await pool.query<Attempt>(`
      DELETE FROM login_attempts WHERE token_hash = $1 AND expires_at > now()
      RETURNING state, nonce, verifier`, [digest(req.cookies[name] ?? '')])
    reply.clearCookie(name, cookie)
    const attempt = rows[0]
    const retry = () => reply.code(400).type('text/html').send(
      '<p>Sign-in failed or expired. <a href="/account">Try again</a></p>')
    if (!attempt) return retry()
    const url = new URL(callback)
    url.search = new URL(req.url, origin).search
    try {
      const tokens = await oidc.authorizationCodeGrant(config, url, {
        expectedState: attempt.state, expectedNonce: attempt.nonce,
        pkceCodeVerifier: attempt.verifier, idTokenExpected: true,
      })
      const claims = tokens.claims()
      if (!claims?.sub) return retry()
      return signIn(req, reply, claims.iss, claims.sub)
    } catch {
      return retry()
    }
  })
}
