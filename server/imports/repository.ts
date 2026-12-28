import type { Pool, PoolClient } from 'pg'
import type { ImportInput, ImportPreview, ImportResult } from '../../src/shared/imports.ts'
import { normalizeName } from '../../src/shared/utils/names.ts'
import { digest, token } from '../auth/session.ts'
import { ownedTeams, TeamError } from '../teams/repository.ts'
import { plan } from './plan.ts'

interface Operation {
  accountId: string
  teamId: string
  input: ImportInput
  operationId: string
  requestDigest: string
}

function fingerprint(input: ImportInput) {
  // Bind row order but allow equivalent day maps sent in a different key order.
  const rows = input.rows.map(({ name, goal, steps }) =>
    [name, goal, Object.keys(steps).sort().map(day => [day, steps[day]])])
  return digest(JSON.stringify([input.revision, input.source, rows]))
}

async function snapshot(client: PoolClient, op: Operation) {
  const [team] = await ownedTeams(client, op.accountId, op.teamId)
  if (!team) throw new TeamError(404, 'Team not found.')
  return team
}

async function saveRows(client: PoolClient, op: Operation, summary: ImportPreview['summary']) {
  if (!summary.added && !summary.inserted && !summary.replaced) return
  const rows = JSON.stringify(op.input.rows.map(row => ({ ...row, key: normalizeName(row.name) })))
  if (summary.added) {
    const added = await client.query(`
      INSERT INTO walkers (team_id, name, normalized_name, goal)
      SELECT $1, name, key, goal
      FROM jsonb_to_recordset($2::jsonb) AS incoming(name text, key text, goal integer)
      ON CONFLICT (team_id, normalized_name) DO NOTHING`, [op.teamId, rows])
    if (added.rowCount !== summary.added) throw new TeamError(409, 'Preview the updated roster again.')
  }

  const written = await client.query(`
    INSERT INTO daily_entries (team_id, walker_id, day, steps, source, updated_by)
    SELECT w.team_id, w.id, cell.key::date, cell.value::integer, 'import', $3
    FROM jsonb_to_recordset($2::jsonb) AS incoming(key text, steps jsonb)
    JOIN walkers w ON w.team_id = $1 AND w.normalized_name = incoming.key
    CROSS JOIN LATERAL jsonb_each_text(incoming.steps) AS cell
    ON CONFLICT (team_id, walker_id, day) DO UPDATE
      SET steps = excluded.steps, source = excluded.source,
          updated_by = excluded.updated_by, updated_at = now()
      WHERE daily_entries.steps IS DISTINCT FROM excluded.steps`, [op.teamId, rows, op.accountId])
  if (written.rowCount !== summary.inserted + summary.replaced) {
    throw new TeamError(409, 'Preview the updated entries again.')
  }
  await client.query('UPDATE teams SET revision = revision + 1 WHERE id = $1', [op.teamId])
}

async function execute(client: PoolClient, op: Operation, previewToken?: string): Promise<ImportPreview | ImportResult> {
  const { teamId, accountId, input, operationId, requestDigest } = op
  const locked = await client.query<{ revision: number }>(`
    SELECT t.revision FROM teams t JOIN team_access a ON a.team_id = t.id
    WHERE t.id = $1 AND a.account_id = $2 AND a.role = 'owner'
    FOR UPDATE OF t, a`, [teamId, accountId])
  const team = locked.rows[0]
  if (!team) throw new TeamError(404, 'Team not found.')

  if (!previewToken) {
    const result = await client.query<{ receipt: ImportResult['receipt'] | null }>(`
      SELECT receipt FROM import_receipts
      WHERE team_id = $1 AND operation_id = $2 AND account_id = $3 AND request_digest = $4
        AND (receipt IS NOT NULL OR expires_at > clock_timestamp())
      FOR UPDATE`, [teamId, operationId, accountId, requestDigest])
    const previous = result.rows[0]
    if (!previous) throw new TeamError(409, 'Import preview expired or changed. Preview it again.')
    // A retry reads the current team but keeps the receipt from the original transaction.
    if (previous.receipt) return { team: await snapshot(client, op), receipt: previous.receipt }
  }

  if (input.revision !== team.revision) {
    throw new TeamError(412, 'The team has changed. Refresh and preview again.')
  }
  const preview = plan(await snapshot(client, op), input)
  if (previewToken) {
    await client.query('DELETE FROM import_receipts WHERE receipt IS NULL AND expires_at <= now()')
    await client.query(`
      INSERT INTO import_receipts (team_id, operation_id, account_id, request_digest)
      VALUES ($1, $2, $3, $4)`, [teamId, operationId, accountId, requestDigest])
    return { token: previewToken, ...preview }
  }

  await saveRows(client, op, preview.summary)
  const updated = await snapshot(client, op)
  const receipt = { ...preview.summary, revision: updated.revision }
  await client.query(`
    UPDATE import_receipts SET receipt = $3
    WHERE team_id = $1 AND operation_id = $2`, [teamId, operationId, receipt])
  return { team: updated, receipt }
}

export async function runImport(pool: Pool, accountId: string, teamId: string,
  input: ImportInput & { token?: string }, commit: boolean) {
  const key = commit ? input.token : token()
  if (!key) throw new TeamError(409, 'Missing import preview. Preview it again.')
  const op = { teamId, accountId, input, operationId: digest(key), requestDigest: fingerprint(input) }
  const client = await pool.connect()
  let discard = false
  try {
    await client.query('BEGIN')
    const result = await execute(client, op, commit ? undefined : key)
    await client.query('COMMIT')
    return result
  } catch (error) {
    try {
      await client.query('ROLLBACK')
    } catch {
      discard = true
    }
    throw error
  } finally {
    client.release(discard)
  }
}
