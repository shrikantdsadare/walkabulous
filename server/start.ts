import * as oidc from 'openid-client'
import { connectDatabase, required } from './database.ts'
import { buildServer } from './app.ts'
import { registerOidc } from './auth/oidc.ts'

async function start() {
  const origin = required('APP_ORIGIN')
  const issuer = new URL(required('OIDC_ISSUER'))
  if (new URL(origin).origin !== origin || !origin.startsWith('https://') ||
    issuer.protocol !== 'https:' || issuer.username || issuer.password || issuer.search || issuer.hash) {
    throw new Error('Invalid origin or issuer')
  }
  const secret = required('OIDC_CLIENT_SECRET')
  const config = await oidc.discovery(issuer, required('OIDC_CLIENT_ID'), secret,
    oidc.ClientSecretBasic(secret))
  oidc.enableNonRepudiationChecks(config)
  const pool = connectDatabase()
  try {
    const schema = await pool.query("SELECT 1 FROM migrations WHERE name IN ('001_roster.sql', '002_entries.sql', '003_imports.sql')")
    if (schema.rowCount !== 3) throw new Error('Migration required')
    const app = buildServer(pool, origin, (api, signIn) =>
      registerOidc(api, pool, origin, signIn, config), true)
    app.addHook('onClose', async () => pool.end())
    await app.listen({ host: '127.0.0.1', port: Number(process.env.PORT || 3100) })
    for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => void app.close())
  } catch (error) {
    await pool.end()
    throw error
  }
}

await start().catch(() => {
  console.error('Startup failed. Check HTTPS origin, identity configuration, database migrations and port.')
  process.exitCode = 1
})
