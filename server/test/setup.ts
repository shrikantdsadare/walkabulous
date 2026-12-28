import type { FastifyInstance } from 'fastify'
import { buildServer } from '../app.ts'
import { database } from './database.ts'

export const origin = 'http://127.0.0.1:3100'

export async function setup() {
  const { pool, stop } = await database()
  const app = buildServer(pool, origin, (api, signIn) => {
    api.post<{ Body: { name: string } }>('/test/session', (req, reply) =>
      signIn(req, reply, 'test', req.body.name))
  })
  return { app, pool, close: async () => { await app.close(); await stop() } }
}

export async function login(app: FastifyInstance, name: string) {
  const response = await app.inject({
    method: 'POST', url: '/test/session', payload: { name },
    headers: { origin, 'x-walk-pack': '1' },
  })
  const cookie = response.cookies.find(c => c.name === 'wp-session')
  if (!cookie) throw new Error('Test sign-in failed: ' + response.statusCode)
  return cookie.name + '=' + cookie.value
}
