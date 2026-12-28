import { exportJWK, generateKeyPair, SignJWT } from 'jose'
import * as oidc from 'openid-client'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { buildServer } from '../app.ts'
import { database } from '../test/database.ts'
import { registerOidc } from './oidc.ts'

const origin = 'https://walkabulous.test'
const issuer = 'https://identity.test'
const clientId = 'walkabulous-test'
const callback = origin + '/api/v1/callback'
const sessionName = '__Host-wp-session'
const attemptName = '__Host-wp-login'

async function provider() {
  const key = await generateKeyPair('RS256')
  const unrelated = await generateKeyPair('RS256')
  const jwk = { ...await exportJWK(key.publicKey), kid: 'test-key', alg: 'RS256' }
  const config = new oidc.Configuration({
    issuer,
    authorization_endpoint: issuer + '/authorize',
    token_endpoint: issuer + '/token',
    jwks_uri: issuer + '/keys',
  }, clientId, 'synthetic-client-secret')
  oidc.enableNonRepudiationChecks(config)

  // Keep the real OIDC client, PKCE and JOSE verification. Only the provider's
  // HTTP endpoints are simulated, with fresh signing keys for this suite.
  const grants = new Map<string, { nonce: string, challenge: string, wrongKey: boolean }>()
  const exchanges: string[] = []
  config[oidc.customFetch] = async (url, options) => {
    if (url === issuer + '/keys') return Response.json({ keys: [jwk] })
    if (url !== issuer + '/token') throw new Error('Unexpected provider endpoint')
    const params = new URLSearchParams(String(options.body))
    const code = params.get('code') ?? ''
    const grant = grants.get(code)
    if (!grant || params.get('redirect_uri') !== callback ||
      params.get('grant_type') !== 'authorization_code' ||
      await oidc.calculatePKCECodeChallenge(params.get('code_verifier') ?? '') !== grant.challenge) {
      return Response.json({ error: 'invalid_grant' }, { status: 400 })
    }
    const idToken = await new SignJWT({ nonce: grant.nonce })
      .setProtectedHeader({ alg: 'RS256', kid: jwk.kid })
      .setIssuer(issuer).setSubject('synthetic-walker').setAudience(clientId)
      .setIssuedAt().setExpirationTime('5m')
      .sign(grant.wrongKey ? unrelated.privateKey : key.privateKey)
    exchanges.push(code)
    return Response.json({ token_type: 'Bearer', access_token: 'synthetic', id_token: idToken })
  }
  return { config, grants, exchanges }
}

let db: Awaited<ReturnType<typeof database>>
let identity: Awaited<ReturnType<typeof provider>>
let app: ReturnType<typeof buildServer>

beforeAll(async () => {
  identity = await provider()
  db = await database()
  app = buildServer(db.pool, origin, (api, signIn) =>
    registerOidc(api, db.pool, origin, signIn, identity.config))
})

afterAll(async () => {
  await app?.close()
  await db?.stop()
})

async function begin(fault?: 'state' | 'nonce' | 'signature') {
  const response = await app.inject('/api/v1/login')
  expect(response.statusCode).toBe(302)
  const target = new URL(response.headers.location!)
  expect(target.origin + target.pathname).toBe(issuer + '/authorize')
  const params = target.searchParams
  expect(params.get('redirect_uri')).toBe(callback)
  expect(params.get('scope')).toBe('openid')
  expect(params.get('response_type')).toBe('code')
  expect(params.get('client_id')).toBe(clientId)
  expect(params.get('code_challenge_method')).toBe('S256')
  const challenge = params.get('code_challenge')!
  const nonce = params.get('nonce')!
  const state = params.get('state')!
  expect(challenge).toBeTruthy()
  expect(nonce).toBeTruthy()
  expect(state).toBeTruthy()
  const login = response.cookies.find(cookie => cookie.name === attemptName)!
  expect(login).toMatchObject({ secure: true, httpOnly: true, path: '/', maxAge: 600 })
  const code = crypto.randomUUID()
  identity.grants.set(code, {
    challenge, nonce: fault === 'nonce' ? 'unrelated' : nonce, wrongKey: fault === 'signature',
  })
  const query = new URLSearchParams({ code, state: fault === 'state' ? 'unrelated' : state })
  const complete = () => app.inject({
    url: '/api/v1/callback?' + query,
    headers: { cookie: attemptName + '=' + login.value },
  })
  return { complete, code }
}

async function readSession(cookie: string) {
  const response = await app.inject({ url: '/api/v1/session', headers: { cookie } })
  expect(response.statusCode).toBe(200)
  expect(response.headers['cache-control']).toBe('no-store')
  return response.json<{ signedIn: boolean, sessionTag?: string }>()
}

async function signIn() {
  const { complete, code } = await begin()
  const result = await complete()
  expect(result.statusCode).toBe(302)
  expect(result.headers.location).toBe('/account')
  expect(identity.exchanges).toContain(code)
  const session = result.cookies.find(cookie => cookie.name === sessionName)!
  expect(session).toMatchObject({ secure: true, httpOnly: true, path: '/', maxAge: 28800 })
  expect(session.sameSite?.toLowerCase()).toBe('lax')
  const cookie = sessionName + '=' + session.value
  const sessionInfo = await readSession(cookie)
  expect(sessionInfo.signedIn).toBe(true)
  expect(sessionInfo.sessionTag).toEqual(expect.any(String))
  expect(sessionInfo.sessionTag).not.toBe(session.value)
  return { cookie, complete, code, sessionTag: sessionInfo.sessionTag! }
}

test('a successful callback consumes its login attempt exactly once', async () => {
  const { complete, code } = await signIn()
  const replay = await complete()
  expect(replay.statusCode).toBe(400)
  expect(replay.cookies.some(cookie => cookie.name === sessionName)).toBe(false)
  expect(identity.exchanges.filter(value => value === code)).toHaveLength(1)
})

test.each(['state', 'nonce', 'signature'] as const)('rejects invalid %s without issuing a session', async fault => {
  const { complete, code } = await begin(fault)
  const result = await complete()
  expect(result.statusCode).toBe(400)
  expect(result.cookies.some(cookie => cookie.name === sessionName)).toBe(false)
  expect(identity.exchanges.includes(code)).toBe(fault !== 'state')
  expect((await complete()).statusCode).toBe(400)
})

test('expired attempts fail before any token exchange', async () => {
  const { complete, code } = await begin()
  await db.pool.query("UPDATE login_attempts SET expires_at = now() - interval '1 minute'")
  expect((await complete()).statusCode).toBe(400)
  expect(identity.exchanges).not.toContain(code)
})

test('logout requires a trusted origin, client header and current session tag before revocation', async () => {
  const { cookie, sessionTag } = await signIn()
  const logout = (headers: Record<string, string>) =>
    app.inject({ method: 'POST', url: '/api/v1/logout', headers: { cookie, ...headers } })
  const headers = { origin, 'x-walk-pack': '1', 'x-session-tag': sessionTag }
  expect((await logout({ origin, 'x-session-tag': sessionTag })).statusCode).toBe(403)
  expect((await logout({ ...headers, origin: 'https://other.test' })).statusCode).toBe(403)
  expect((await logout({ origin, 'x-walk-pack': '1' })).statusCode).toBe(401)
  expect((await logout({ ...headers, 'x-session-tag': 'unrelated' })).statusCode).toBe(401)
  expect(await readSession(cookie)).toMatchObject({ signedIn: true, sessionTag })
  const result = await logout(headers)
  expect(result.statusCode).toBe(200)
  expect(result.cookies.find(c => c.name === sessionName)?.value).toBe('')
  expect((await readSession(cookie)).signedIn).toBe(false)
})

test('an expired session no longer grants team access', async () => {
  const { cookie } = await signIn()
  await db.pool.query("UPDATE sessions SET expires_at = now() - interval '1 minute'")
  expect((await readSession(cookie)).signedIn).toBe(false)
  const result = await app.inject({ url: '/api/v1/teams', headers: { cookie } })
  expect(result.statusCode).toBe(401)
})
