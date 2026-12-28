import { readFileSync } from 'node:fs'
import Fastify, { type FastifyInstance } from 'fastify'
import cookies from '@fastify/cookie'
import assets from '@fastify/static'
import type { Pool } from 'pg'
import { fileURLToPath } from 'node:url'
import { sessionRoutes, type SignIn } from './auth/session.ts'
import { registerTeams } from './teams/index.ts'
import { registerReports } from './reports/index.ts'
import { registerImports } from './imports/index.ts'

export function buildServer(pool: Pool, origin: string,
  identity: (app: FastifyInstance, signIn: SignIn) => void, serveUi = false) {
  const app = Fastify({ bodyLimit: 16384, requestTimeout: 15000 })
  app.setErrorHandler((err, _req, reply) => {
    const code = (err as { statusCode?: number }).statusCode ?? 500
    const status = code >= 400 && code < 500 ? code : 500
    return reply.code(status).send({ error: status === 500 ? 'Service unavailable.' : 'Invalid request.' })
  })
  app.addHook('onRequest', async (_req, reply) => {
    reply.header('Referrer-Policy', 'no-referrer')
      .header('X-Content-Type-Options', 'nosniff')
      .header('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; font-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
  })

  app.register(async api => {
    await api.register(cookies)
    const signIn = sessionRoutes(api, pool, origin)
    identity(api, signIn)
    api.register(async teams => {
      teams.addHook('onRequest', async (req, reply) => {
        if (!req.accountId || req.headers['x-session-tag'] !== req.sessionTag) {
          return reply.code(401).send({ error: 'Please sign in.' })
        }
      })
      await registerTeams(teams, pool)
      registerReports(teams, pool)
      registerImports(teams, pool)
    })
  })
  if (serveUi) {
    const html = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8')
      .replace('</head>', '<meta name="walk-pack-api" content="enabled"></head>')
    app.get('/', (_req, reply) => reply.type('text/html').send(html))
    app.register(assets, { root: fileURLToPath(new URL('../dist/', import.meta.url)) })
    app.get('/account', (_req, reply) => reply.sendFile('index.html'))
  }
  return app
}
