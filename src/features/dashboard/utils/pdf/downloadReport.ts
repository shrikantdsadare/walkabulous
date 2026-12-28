import { appName } from '../../../../shared/brand'
import { PDFDocument, PageSizes } from 'pdf-lib'
import type { Team } from '../../../../shared/types'
import { report, type Period } from '../metrics'
import { drawing, resources } from './drawing'
import { boardSize, leaderboard, personal } from './details'
import { overview } from './overview'

export async function createReport(team: Team, day: string, period: Period, signal?: AbortSignal) {
  signal?.throwIfAborted()
  const doc = await PDFDocument.create()
  const fonts = await resources(doc)
  const current = report(team.members, day, period)
  const prior = report(team.members, day, period, -1)
  const pages = team.members.length + 1
  doc.setTitle(appName + ' | ' + team.name + ' | ' + current.title)
  doc.setCreator(appName)
  const first = drawing(doc.addPage(boardSize(team.members.length)), fonts)
  await overview(first, team.name, period, current, prior, 1, pages)
  await leaderboard(first, current.rows)

  const people = new Map(team.members.map(member => [member.id, member]))
  const previous = new Map(prior.rows.map(row => [row.member.id, row]))
  for (const [index, { member }] of current.rows.entries()) {
    if (index % 10 === 0) await new Promise(resolve => setTimeout(resolve, 0))
    signal?.throwIfAborted()
    const data = report([people.get(member.id)!], day, period)
    const pen = drawing(doc.addPage(PageSizes.A4), fonts)
    await overview(pen, team.name, period, data, previous.get(member.id)!, index + 2, pages, member.name)
    personal(pen, data)
  }
  return doc.save()
}

export async function downloadReport(team: Team, day: string, period: Period, signal?: AbortSignal) {
  const bytes = await createReport(team, day, period, signal)
  signal?.throwIfAborted()
  const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = appName + '-' + period + '-' + day + '.pdf'
  try {
    document.body.append(link)
    link.click()
  } finally {
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href), 60000)
  }
}
