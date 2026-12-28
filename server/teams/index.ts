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
const walker = z.strictObject({ name: name(80), goal: z.int().min(1).max(999999), revision })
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
