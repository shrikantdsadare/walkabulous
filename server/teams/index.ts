import type { FastifyInstance, FastifyReply } from 'fastify'
import type { Pool } from 'pg'
import { z } from 'zod'
import { ownedTeams, saveTeam, TeamError, type Change } from './repository.ts'

const name = (max: number) => z.string()
  .transform(value => value.trim().replace(/\s+/g, ' ').normalize('NFC'))
  .pipe(z.string().min(1).max(max).refine(value => !value.includes('\0') && !/\p{Cs}/u.test(value)))

const revision = z.int().positive().max(2147483647)
const teamCreate = z.strictObject({ name: name(40) })
const teamRename = teamCreate.extend({ revision })
const goal = z.int().min(1).max(999999)
const walker = z.strictObject({ name: name(80), goal, revision })
const goals = z.strictObject({ revision, walkerId: z.guid().nullable(), goal })
const entry = z.strictObject({
  walkerId: z.guid().toLowerCase(),
  date: z.iso.date().refine(day => !day.startsWith('0000')),
  steps: z.int().min(0).max(999999).nullable(),
})
const batch = z.strictObject({
  revision,
  entries: z.array(entry).min(1).max(1000),
})
const teamPath = z.object({ teamId: z.guid() })
const walkerPath = teamPath.extend({ walkerId: z.guid() })

function invalid(reply: FastifyReply) {
  return reply.code(422).send({ error: 'Check the name, goal and revision fields.' })
}

function missing(reply: FastifyReply) {
  return reply.code(404).send({ error: 'Team or walker not found.' })
}

export function registerTeams(app: FastifyInstance, pool: Pool) {
  const base = '/api/v1/teams'
  const detail = base + '/:teamId'
  const walkers = detail + '/walkers'

  async function submit(reply: FastifyReply, change: Change) {
    try {
      const team = await saveTeam(pool, reply.request.accountId, change)
      return reply.code(reply.request.method === 'POST' ? 201 : 200).send(team)
    } catch (error) {
      if (error instanceof TeamError) return reply.code(error.statusCode).send({ error: error.message })
      throw error
    }
  }

  app.get(base, async request => ({ teams: await ownedTeams(pool, request.accountId) }))

  app.get(detail, async (request, reply) => {
    const params = teamPath.safeParse(request.params)
    if (!params.success) return missing(reply)
    const [team] = await ownedTeams(pool, request.accountId, params.data.teamId)
    return team ?? missing(reply)
  })

  app.post(base, async (request, reply) => {
    const body = teamCreate.safeParse(request.body)
    if (!body.success) return invalid(reply)
    return submit(reply, { kind: 'create', ...body.data })
  })

  app.patch(detail, async (request, reply) => {
    const params = teamPath.safeParse(request.params)
    if (!params.success) return missing(reply)
    const body = teamRename.safeParse(request.body)
    if (!body.success) return invalid(reply)
    return submit(reply, { kind: 'rename', ...params.data, ...body.data })
  })

  app.patch(detail + '/entries', { bodyLimit: 128 * 1024 }, async (request, reply) => {
    const params = teamPath.safeParse(request.params)
    if (!params.success) return missing(reply)
    const body = batch.safeParse(request.body)
    if (!body.success) {
      const [, index] = body.error.issues[0]!.path
      const error = typeof index === 'number'
        ? `Entry ${index + 1} needs a walker ID, calendar date and steps from 0 to 999999 or null.`
        : 'Provide the current revision and 1 to 1000 entries.'
      return reply.code(422).send({ error })
    }
    const seen = new Set<string>()
    for (const { walkerId, date } of body.data.entries) {
      const key = walkerId + date
      if (seen.has(key)) return reply.code(422).send({ error: 'Duplicate walker and date.' })
      seen.add(key)
    }
    return submit(reply, { kind: 'entries', ...params.data, ...body.data })
  })

  app.patch(detail + '/goals', async (request, reply) => {
    const params = teamPath.safeParse(request.params)
    if (!params.success) return missing(reply)
    const body = goals.safeParse(request.body)
    if (!body.success) {
      return reply.code(422).send({
        error: 'Provide the revision, a walker ID or null for everyone, and a goal from 1 to 999999.',
      })
    }
    return submit(reply, { kind: 'goals', ...params.data, ...body.data })
  })

  app.post(walkers, async (request, reply) => {
    const params = teamPath.safeParse(request.params)
    if (!params.success) return missing(reply)
    const body = walker.safeParse(request.body)
    if (!body.success) return invalid(reply)
    return submit(reply, { kind: 'walker', ...params.data, ...body.data })
  })

  app.patch(walkers + '/:walkerId', async (request, reply) => {
    const params = walkerPath.safeParse(request.params)
    if (!params.success) return missing(reply)
    const body = walker.safeParse(request.body)
    if (!body.success) return invalid(reply)
    return submit(reply, { kind: 'walker', ...params.data, ...body.data })
  })
}
