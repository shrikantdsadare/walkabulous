import { buildServer } from './app.ts'
import { database } from './test/database.ts'

if (process.env.NODE_ENV === 'production') throw new Error('Development only')
const origin = 'http://127.0.0.1:3100'
const { pool, stop } = await database()
const app = buildServer(pool, origin, (api, signIn) => {
  api.get('/api/v1/login', async (req, reply) => {
    const demo = new URL(req.url, origin).searchParams.get('demo')
    if (demo === 'A' || demo === 'B') {
      if (req.headers['sec-fetch-site'] !== 'same-origin') return reply.code(403).send()
      return signIn(req, reply, 'local-demo', demo)
    }
    return reply.type('text/html').send(`<!doctype html><html lang="en">
      <title>WalkAbulous development</title>
      <h1>Temporary demo accounts</h1>
      <p>Use sample names only. All account data is erased when this server stops.</p>
      <p><a href="?demo=A">Sign in as Demo A</a></p>
      <p><a href="?demo=B">Sign in as Demo B</a></p></html>`)
  })
}, true)
app.addHook('onRequest', async (req, reply) => {
  if (req.headers.host !== new URL(origin).host) return reply.code(403).send()
})
app.addHook('onClose', stop)
try {
  await app.listen({ host: '127.0.0.1', port: 3100 })
  console.log('Temporary demo at ' + origin + '/account')
  for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => void app.close())
} catch (error) {
  await stop()
  throw error
}
