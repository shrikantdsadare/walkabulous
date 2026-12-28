import type { Member, Team } from './types.ts'

export type ImportRow = Omit<Member, 'id'>
export type ImportInput = {
  revision: number
  source: 'csv' | 'local'
  rows: ImportRow[]
}
export type ImportSummary = {
  added: number
  matched: number
  inserted: number
  replaced: number
  unchanged: number
  total: number
}
export type ImportPreview = {
  token: string
  summary: ImportSummary
  matches: {
    name: string
    walkerId: string | null
    goal: number
    changes: { date: string, before: number, after: number }[]
  }[]
}
export type ImportCommit = ImportInput & { token: string }
export type ImportResult = {
  team: Team & { revision: number }
  receipt: ImportSummary & { revision: number }
}
