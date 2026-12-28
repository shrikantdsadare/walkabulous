import { PDFDocument, PageSizes } from 'pdf-lib'
import { expect, test } from 'vitest'
import type { Team } from '../../../../shared/types'
import { report, type Period } from '../metrics'
import { shortfalls } from './details'
import { createReport } from './downloadReport'

const day = '2024-02-29'

function roster(size: number): Team {
  const members = Array.from({ length: size }, (_, i) => ({
    id: String(i), name: 'Walker ' + (i + 1), goal: 7000, steps: { '2024-02-28': 7000, [day]: i * 1200 },
  }))
  return { id: 't', name: 'Trail Club', members }
}

async function checkPages(team: Team, period: Period) {
  const bytes = await createReport(team, day, period)
  const doc = await PDFDocument.load(bytes, { throwOnInvalidObject: true })
  expect(doc.getPageCount()).toBe(team.members.length + 1)
  expect(doc.getTitle()).toBe('WalkAbulous | Trail Club | ' + report(team.members, day, period).title)
  expect(doc.getCreator()).toBe('WalkAbulous')
  const logos = new Set<string>()
  const data = report(team.members, day, period)
  const totals = [data.total, ...data.rows.map(row => row.total)]
  for (const [index, page] of doc.getPages().entries()) {
    expect(page.getWidth()).toBeCloseTo(PageSizes.A4[0])
    if (index === 0 && team.members.length > 14) expect(page.getHeight()).toBeGreaterThan(PageSizes.A4[1])
    else expect(page.getHeight()).toBeCloseTo(PageSizes.A4[1])
    expect(page.node.Contents()).toBeDefined()
    const images = page.node.normalizedEntries().XObject.values()
    expect(images).toHaveLength(totals[index] ? 2 : 1)
    logos.add(String(images[0]))
  }
  expect(logos.size).toBe(1)
}

test.each(['Day', 'Week', 'Month', 'Year'] as const)('%s exports one team page and a page per member', async period => {
  const team = roster(3)
  team.members[2]!.steps = {}
  await checkPages(team, period)
})

test.each([0, 14, 15])('fits %i leaderboard entries on page one', async size => {
  await checkPages(roster(size), 'Week')
})

test('maps missed steps to the correct weekdays and months across leap day', () => {
  const team = roster(1)
  team.members[0]!.steps['2024-03-01'] = 6200
  expect(shortfalls(report(team.members, day, 'Week'))).toEqual([0, 0, 0, 7000, 800, 0, 0])
  expect(shortfalls(report(team.members, day, 'Year'))).toEqual([0, 7000, 800, 0, 0, 0, 0, 0, 0, 0, 0, 0])
})
