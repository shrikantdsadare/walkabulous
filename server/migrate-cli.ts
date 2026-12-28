import { connectDatabase } from './database.ts'
import { migrate } from './migrate.ts'

async function run() {
  const pool = connectDatabase()
  try {
    await migrate(pool)
  } finally {
    await pool.end()
  }
}

await run().catch(() => {
  console.error('Migration failed. Check DATABASE_URL, database access and schema.')
  process.exitCode = 1
})
