import type { Pool, PoolClient } from 'pg'
import type { Team } from '../../src/shared/types.ts'
import { normalizeName } from '../../src/shared/utils/names.ts'

type Snapshot = Team & { revision: number }

interface Entry {
  walkerId: string
  date: string
  steps: number | null
}

export type Change =
  | { kind: 'entries', teamId: string, revision: number, entries: Entry[] }
  | { kind: 'goals', teamId: string, revision: number, walkerId: string | null, goal: number }
  | { kind: 'create', name: string }
  | { kind: 'rename', teamId: string, revision: number, name: string }
  | { kind: 'walker', teamId: string, revision: number, name: string, goal: number, walkerId?: string }

export class TeamError extends Error {
  statusCode: number

  constructor(statusCode: number, message: string) {
    super(message)
    this.statusCode = statusCode
  }
}

interface ReportWindow {
  start: string
  end: string
  walkerId?: string
}

export async function ownedTeams(db: Pool | PoolClient, accountId: string,
  teamId?: string, window?: ReportWindow) {
  const result = await db.query<Snapshot>(`
    SELECT t.id, t.name, t.revision,
           COALESCE(json_agg(json_build_object(
             'id', w.id, 'name', w.name, 'goal', w.goal, 'steps', COALESCE((
               SELECT json_object_agg(to_char(e.day, 'YYYY-MM-DD'), e.steps)
               FROM daily_entries e WHERE e.team_id = w.team_id AND e.walker_id = w.id
                 AND e.day BETWEEN $3::date AND $4::date
             ), '{}'::json)
           ) ORDER BY w.created_at, w.id) FILTER (WHERE w.id IS NOT NULL), '[]'::json) AS members
    FROM teams t
    JOIN team_access a ON a.team_id = t.id
    LEFT JOIN walkers w ON w.team_id = t.id AND ($5::uuid IS NULL OR w.id = $5)
    WHERE a.account_id = $1 AND a.role = 'owner' AND ($2::uuid IS NULL OR t.id = $2)
    GROUP BY t.id
    ORDER BY t.created_at, t.id`, [
    accountId, teamId ?? null, window?.start ?? '0001-01-01', window?.end ?? '9999-12-31',
    window?.walkerId ?? null,
  ])
  return result.rows
}

async function checkName(client: PoolClient, accountId: string, name: string, except?: string) {
  const { rows } = await client.query<{ name: string }>(`
    SELECT t.name FROM teams t JOIN team_access a ON a.team_id = t.id
    WHERE a.account_id = $1 AND a.role = 'owner' AND t.id IS DISTINCT FROM $2::uuid`,
  [accountId, except ?? null])
  const key = normalizeName(name)
  if (rows.some(row => normalizeName(row.name) === key)) {
    throw new TeamError(409, 'This team name is already in use.')
  }
}

async function changeWalker(client: PoolClient, change: Extract<Change, { kind: 'walker' }>) {
  const { teamId, name, goal, walkerId } = change
  const values = [teamId, name, normalizeName(name), goal]
  try {
    if (walkerId) {
      const updated = await client.query(`
        UPDATE walkers SET name = $2, normalized_name = $3, goal = $4
        WHERE team_id = $1 AND id = $5`, [...values, walkerId])
      if (!updated.rowCount) throw new TeamError(404, 'Walker not found.')
    } else {
      await client.query(`
        INSERT INTO walkers (team_id, name, normalized_name, goal) VALUES ($1, $2, $3, $4)`, values)
    }
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === '23505') {
      throw new TeamError(409, 'This walker name is already in use in this team.')
    }
    throw error
  }
}

async function changeEntries(client: PoolClient, accountId: string, teamId: string, entries: Entry[]) {
  // Validate the whole batch before writing, including walkers referenced only by deletions.
  const walkerIds = new Set(entries.map(entry => entry.walkerId))
  const walkers = await client.query(
    'SELECT id FROM walkers WHERE team_id = $1 AND id = ANY($2::uuid[]) FOR KEY SHARE',
    [teamId, [...walkerIds]],
  )
  if (walkers.rowCount !== walkerIds.size) throw new TeamError(404, 'Walker not found.')

  const clears = entries.filter(entry => entry.steps === null)
  if (clears.length) {
    await client.query(`
      DELETE FROM daily_entries e
      USING json_to_recordset($2::json) AS cell("walkerId" uuid, date date)
      WHERE e.team_id = $1 AND e.walker_id = cell."walkerId" AND e.day = cell.date`,
    [teamId, JSON.stringify(clears)])
  }

  const writes = entries.filter(entry => entry.steps !== null)
  if (writes.length) {
    await client.query(`
      INSERT INTO daily_entries (team_id, walker_id, day, steps, source, updated_by)
      SELECT $1, cell."walkerId", cell.date, cell.steps, 'manual', $3
      FROM json_to_recordset($2::json) AS cell("walkerId" uuid, date date, steps integer)
      ON CONFLICT (team_id, walker_id, day) DO UPDATE
        SET steps = excluded.steps, source = excluded.source,
            updated_by = excluded.updated_by, updated_at = now()`,
    [teamId, JSON.stringify(writes), accountId])
  }
}

async function applyChange(client: PoolClient, accountId: string, change: Change) {
  // Serialize naming decisions even when the owner has no teams to lock yet.
  if (change.kind === 'create' || change.kind === 'rename') {
    const account = await client.query('SELECT id FROM accounts WHERE id = $1 FOR NO KEY UPDATE', [accountId])
    if (!account.rowCount) throw new TeamError(404, 'Account not found.')
  }

  if (change.kind === 'create') {
    await checkName(client, accountId, change.name)
    const result = await client.query<{ id: string }>(
      'INSERT INTO teams (name) VALUES ($1) RETURNING id', [change.name],
    )
    const teamId = result.rows[0]!.id
    await client.query("INSERT INTO team_access (team_id, account_id, role) VALUES ($1, $2, 'owner')",
      [teamId, accountId])
    return teamId
  }

  const { teamId, revision } = change
  const { rows } = await client.query<{ revision: number }>(`
    SELECT t.revision FROM teams t JOIN team_access a ON a.team_id = t.id
    WHERE t.id = $1 AND a.account_id = $2 AND a.role = 'owner'
    FOR UPDATE OF t, a`, [teamId, accountId])
  if (!rows[0]) throw new TeamError(404, 'Team not found.')
  if (rows[0].revision !== revision) {
    throw new TeamError(412, 'The team has changed. Refresh and review your edits.')
  }

  if (change.kind === 'rename') {
    await checkName(client, accountId, change.name, teamId)
    await client.query('UPDATE teams SET name = $2 WHERE id = $1', [teamId, change.name])
  } else if (change.kind === 'entries') {
    await changeEntries(client, accountId, teamId, change.entries)
  } else if (change.kind === 'goals') {
    const result = await client.query(
      'UPDATE walkers SET goal = $3 WHERE team_id = $1 AND ($2::uuid IS NULL OR id = $2)',
      [teamId, change.walkerId, change.goal],
    )
    if (!result.rowCount) {
      if (change.walkerId) throw new TeamError(404, 'Walker not found.')
      throw new TeamError(422, 'Add a walker before setting goals.')
    }
  } else {
    await changeWalker(client, change)
  }
  await client.query('UPDATE teams SET revision = revision + 1 WHERE id = $1', [teamId])
  return teamId
}

export async function saveTeam(pool: Pool, accountId: string, change: Change) {
  const client = await pool.connect()
  let discard = false
  try {
    await client.query('BEGIN')
    const teamId = await applyChange(client, accountId, change)
    const [team] = await ownedTeams(client, accountId, teamId)
    if (!team) throw new TeamError(404, 'Team not found.')
    await client.query('COMMIT')
    return team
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
