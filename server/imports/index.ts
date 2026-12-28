import type { FastifyInstance } from 'fastify'
import type { Pool } from 'pg'
import { z } from 'zod'
import { TeamError } from '../teams/repository.ts'
import { parseInput } from './plan.ts'
import { runImport } from './repository.ts'

const path = z.object({ teamId: z.guid() })

export function registerImports(app: FastifyInstance, pool: Pool) {
  const base = '/api/v1/teams/:teamId/imports/'
  for (const action of ['preview', 'commit']) {
    app.post(base + action, { bodyLimit: 2 * 1024 * 1024 }, async (request, reply) => {
      const params = path.safeParse(request.params)
      if (!params.success) return reply.code(404).send({ error: 'Team not found.' })

      try {
        const commit = action === 'commit'
        const input = parseInput(request.body, commit)
        return await runImport(pool, request.accountId, params.data.teamId, input, commit)
      } catch (error) {
        if (error instanceof TeamError) return reply.code(error.statusCode).send({ error: error.message })
        throw error
      }
    })
  }
}
