import type { FastifyInstance } from 'fastify'
import type { Pool } from 'pg'
import { z } from 'zod'
import { bounds, dashboardReports, periods, report } from '../../src/shared/utils/metrics.ts'
import { ownedTeams } from '../teams/repository.ts'

const teamPath = z.object({ teamId: z.guid().toLowerCase() })
const memberPath = teamPath.extend({ walkerId: z.guid().toLowerCase() })
const range = z.strictObject({
  day: z.iso.date().refine(day => !day.startsWith('0000')),
  period: z.enum(periods),
})
const filter = range.extend({ walkerId: z.guid().toLowerCase().optional() })
const missing = { error: 'Team or walker not found.' }
const invalid = { error: 'Choose a calendar date, period and valid member.' }

export function registerReports(app: FastifyInstance, pool: Pool) {
  const base = '/api/v1/teams/:teamId'
  app.get(base + '/report', async (req, reply) => {
    const path = teamPath.safeParse(req.params)
    const query = filter.safeParse(req.query)
    if (!path.success) return reply.code(404).send(missing)
    if (!query.success) return reply.code(422).send(invalid)
    const { day, period, walkerId } = query.data
    const prior = bounds(day, period, -1)
    const [team] = await ownedTeams(pool, req.accountId, path.data.teamId, {
      start: prior.start < '0001-01-01' ? '0001-01-01' : prior.start,
      end: bounds(day, period).end,
    })
    if (!team || (walkerId && !team.members.some(m => m.id === walkerId))) {
      return reply.code(404).send(missing)
    }
    const { data, previous, board } = dashboardReports(team.members, day, period, walkerId)
    return { revision: team.revision, current: data, previous, standings: board.rows }
  })

  app.get(base + '/walkers/:walkerId/misses', async (req, reply) => {
    const path = memberPath.safeParse(req.params)
    const query = range.safeParse(req.query)
    if (!path.success) return reply.code(404).send(missing)
    if (!query.success) return reply.code(422).send(invalid)
    const { day, period } = query.data
    const [team] = await ownedTeams(pool, req.accountId, path.data.teamId, {
      ...bounds(day, period), walkerId: path.data.walkerId,
    })
    const member = team?.members[0]
    if (!team || !member) return reply.code(404).send(missing)
    const { start, end, rows } = report([member], day, period)
    return { revision: team.revision, start, end, ...rows[0] }
  })
}
