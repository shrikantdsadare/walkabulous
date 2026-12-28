import type { Member } from '../types'

export const periods = ['Day', 'Week', 'Month', 'Year'] as const
export type Period = typeof periods[number]
const iso = (d: Date) => {
  if (d.getUTCFullYear() > 9999) return '9999-12-31'
  return d.toISOString().slice(0, 10)
}
const format = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Date(day).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' })

export function bounds(day: string, period: Period, offset = 0) {
  const date = new Date(day)
  if (period === 'Day') {
    date.setUTCDate(date.getUTCDate() + offset)
    return { start: iso(date), end: iso(date) }
  }
  if (period === 'Week') {
    date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7 + offset * 7)
  } else {
    date.setUTCDate(1)
    if (period === 'Month') date.setUTCMonth(date.getUTCMonth() + offset)
    else date.setUTCFullYear(date.getUTCFullYear() + offset, 0)
  }
  const start = iso(date)
  if (period === 'Week') date.setUTCDate(date.getUTCDate() + 6)
  else date.setUTCMonth(date.getUTCMonth() + (period === 'Month' ? 1 : 12), 0)
  return { start, end: iso(date) }
}

export function label(start: string, end: string, period: Period) {
  if (period === 'Day') return format(start, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
  if (period === 'Year') return start.slice(0, 4)
  if (period === 'Month') return format(start, { month: 'long', year: 'numeric' })
  const head = format(start, { month: 'short', day: 'numeric',
    year: start.slice(0,4) === end.slice(0,4) ? undefined : 'numeric' })
  if (start.slice(0,7) === end.slice(0,7)) return head + ' – ' + Number(end.slice(-2)) + ', ' + end.slice(0,4)
  return head + ' – ' + format(end, { month: 'short',
    day: 'numeric', year: 'numeric' })
}

export function summarize(values: number[], hits: number) {
  const total = values.reduce((a, b) => a + b, 0)
  return { total, km: total * 0.00075, count: values.length, hits, misses: values.length - hits,
    avg: values.length ? Math.round(total / values.length) : 0,
    rate: values.length ? Math.round(100 * hits / values.length) : 0 }
}

export function report(members: Member[], day: string, period: Period, offset = 0) {
  const { start, end } = bounds(day, period, offset)
  const groups = new Map<string, { values: number[], hits: number, name: string, detail: string }>()
  const monthly = period === 'Year'
  for (const d = new Date(start); d.getTime() <= Date.parse(end); d.setUTCDate(d.getUTCDate() + 1)) {
    const key = iso(d).slice(0, monthly ? 7 : 10)
    if (!groups.has(key)) groups.set(key, {
      values: [], hits: 0,
      name: period === 'Week' ? format(iso(d), { weekday: 'short' })
        : monthly ? format(iso(d), { month: 'short' }) : String(d.getUTCDate()),
      detail: format(iso(d), { month: 'short', day: monthly ? undefined : 'numeric' }),
    })
  }

  const rows = members.map(member => {
    const values: number[] = []
    const missedDays: { date: string, steps: number, shortfall: number }[] = []
    for (const [date, steps] of Object.entries(member.steps)) {
      if (date < start || date > end) continue
      const group = groups.get(date.slice(0, monthly ? 7 : 10))!
      group.values.push(steps)
      values.push(steps)
      if (steps >= member.goal) group.hits++
      else missedDays.push({ date, steps, shortfall: member.goal - steps })
    }
    const { id, name, goal } = member
    missedDays.sort((a, b) => b.date.localeCompare(a.date))
    const shortfall = missedDays.reduce((sum, day) => sum + day.shortfall, 0)
    return { member: { id, name, goal }, missedDays, shortfall, ...summarize(values, values.length - missedDays.length) }
  }).sort((a, b) => Number(!a.count) - Number(!b.count) || a.misses - b.misses || b.total - a.total)
  const points = [...groups.values()].map(({ name, detail, values, hits }) =>
    ({ name, detail, ...summarize(values, hits) }))
  return {
    ...summarize([...groups.values()].flatMap(g => g.values), rows.reduce((s, r) => s + r.hits, 0)),
    start, end, points, rows, title: label(start, end, period),
  }
}

export type Report = ReturnType<typeof report>

export function dashboardReports(members: Member[], day: string, period: Period, person = '') {
  const selected = person ? members.filter(member => member.id === person) : members
  const data = report(selected, day, period)
  const previous = report(selected, day, period, -1)
  const board = person ? report(members, day, period) : data
  return { data, previous, board }
}
