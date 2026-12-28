import { appName } from '../../../../shared/brand'
import { journey } from '../journey'
import { num, type Period, type Report } from '../metrics'
import { ink, mint, muted, orange, paper, purple, rule, tint, width, type Pen } from './drawing'

type Stats = Pick<Report, 'total' | 'km' | 'avg' | 'rate' | 'count'>
const cards = [
  ['total', 'Total steps', '', purple], ['km', 'Distance', ' km', mint],
  ['avg', 'Daily average', '', orange], ['rate', 'Goal hit rate', '%', purple],
] as const

function summary({ text, box }: Pen, data: Stats, prior: Stats, period: Period) {
  cards.forEach(([key, title, unit, color], i) => {
    const x = 30 + 136 * i
    box(x, 145, 127, 73)
    box(x, 145, 127, 3, color)
    text(title, x + 10, 164, 9, muted, true)
    text(data.count ? num(data[key]) + unit : '—', x + 10, 188, 17, ink, true, 108)
    const previous = prior.count ? num(prior[key]) + unit : '—'
    text('Prev. ' + period.toLowerCase() + '   ' + previous, x + 10, 205, 8, muted, false, 108)
  })
}

function activity({ text, box }: Pen, data: Report) {
  text('Step activity', 30, 248, 15, ink, true)
  if (!data.count) {
    box(30, 265, 535, 105)
    text('No entries for this period', 219, 320, 12, muted, true)
    return
  }
  const max = Math.max(...data.points.map(point => point.total), 1)
  const slot = 490 / data.points.length
  const bar = Math.min(48, slot * .66)
  text('Purple = logged steps     /     Orange = recorded zero     /     Dash = missing', 565, 246, 8, muted, false, 335, true)
  for (const fraction of [0, .5, 1]) {
    const y = 357 - fraction * 89
    box(75, y, 490, .65, rule)
    if (fraction === .5 && max === 1) continue
    text(num(Math.round(max * fraction)), 69, y + 3, 8, muted, false, 40, true)
  }
  data.points.forEach((point, i) => {
    const x = 75 + slot * (i + .5)
    const h = Math.max(2, 89 * point.total / max)
    if (point.count) box(x - bar / 2, 357 - h, bar, h, point.total ? purple : orange)
    else text('—', x - 4, 351, 8, muted)
    const label = data.points.length === 1 ? point.detail : point.name
    text(label, x - label.length * 2.1, 372, 8, muted, true, slot - 1)
  })
}

async function route({ text, box, destination }: Pen, km: number) {
  const { from, to, comparison, distance } = journey(km)
  box(30, 392, 535, 62, tint)
  if (km) await destination(to, 30, 392, 62)
  const left = km ? 105 : 44
  text('INDIA JOURNEY', left, 413, 8, purple, true)
  text(km ? from + '   /   ' + to : 'Ready for the first step', left, 436, 14, ink, true, 203)
  const line = km ? (km < .05 ? '<0.1' : num(km)) + ' km is ' + comparison + ' the ' + num(distance) + ' km route.'
    : 'Log steps to discover a distance across India.'
  text(line, 550, 427, 10, purple, true, 230, true)
}

export async function overview(pen: Pen, team: string, period: Period, data: Report,
  previous: Stats, page: number, pages: number, person?: string) {
  const { box, text, name, height } = pen
  box(0, 0, pen.width, 125, ink)
  box(0, 0, pen.width, 5, purple)
  pen.logo(30, 15, 27)
  text(appName, 64, 34, 15, paper, true)
  text(period.toUpperCase() + '    /    ' + data.title, width - 30, 33, 11, paper, true, 350, true)
  text(person ? 'MEMBER OVERVIEW' : 'TEAM OVERVIEW', 30, 60, 9, tint, true)
  await name(person ?? team, 30, 88, 24, 531, true)
  if (person) await name(team, 30, 108, 10, 530, true)
  else text(data.rows.length + ' members    /    ' + data.count + ' logged person-days', 30, 108, 10, tint)
  summary(pen, data, previous, period)
  activity(pen, data)
  await route(pen, data.km)
  box(30, height - 39, pen.width - 60, .6, rule)
  text('Average and goals use logged days only. Distance assumes 0.75 m per step and straight-line routes.',
    30, height - 21, 8, muted)
  text(page + '  /  ' + pages, pen.width - 30, height - 21, 9, purple, true, 70, true)
}
