import { num, type Report } from '../metrics'
import { ranks } from '../ranks'
import { grey, height, ink, mint, muted, orange, purple, tint, width, type Pen } from './drawing'

// Keep a single team page. Split very large standings into columns so PDF viewers
// never need to render a page taller than the 14,400-point compatibility limit.
export function boardSize(count: number): [number, number] {
  const columns = Math.max(1, Math.ceil(count / 500))
  const rows = Math.ceil(count / columns)
  return [width * columns, Math.max(height, 560 + rows * 19)]
}

export async function leaderboard(pen: Pen, rows: Report['rows']) {
  const { text, name, box } = pen
  const places = ranks(rows)
  const columns = Math.round(pen.width / width)
  const perColumn = Math.ceil(rows.length / columns)
  for (let column = 0; column < columns; column++) {
    const x = column * width
    const top = column ? 153 : 485
    text('Leaderboard', x + 30, top, 15, ink, true)
    text('Fewest misses first, then highest total steps', x + 565, top, 9, muted, false, 300, true)
    box(x + 30, top + 11, 535, 23, tint)
    const cells = [280, 337, 418, 495, 553]
    text('Rank', x + 38, top + 26, 8, purple, true)
    text('Member', x + 76, top + 26, 8, purple, true)
    const labels = ['Goal', 'Misses', 'Steps', 'Daily avg', 'Hit rate']
    labels.forEach((label, i) => text(label, x + cells[i]!, top + 26, 8, purple, true, 50, true))
    for (let i = 0; i < perColumn; i++) {
      const index = column * perColumn + i
      const row = rows[index]
      if (!row) break
      const y = top + 47 + i * 19
      if (i % 2 === 0) box(x + 30, y - 13, 535, 19, grey)
      text(String(places[index]), x + 40, y, 9, purple, true)
      await name(row.member.name, x + 76, y, 9, 145)
      const values = [num(row.member.goal), String(row.misses), num(row.total), num(row.avg), row.rate + '%']
      values.forEach((value, j) => {
        text(j && !row.count ? '—' : value, x + cells[j]!, y, 9, j === 1 && row.misses ? orange : ink,
          j === 2, j === 2 ? 74 : 52, true)
      })
    }
  }
}

export function personal({ text, box }: Pen, data: Report) {
  const row = data.rows[0]!
  text('Goal progress', 30, 485, 15, ink, true)
  const stats = [
    ['Daily goal', num(row.member.goal)], ['Days met', row.hits + ' of ' + row.count],
    ['Missed days', String(row.misses)], ['Steps short', num(row.shortfall)],
  ] as const
  stats.forEach(([label, value], index) => {
    const x = 30 + index * 136
    box(x, 498, 127, 48)
    text(label, x + 10, 515, 9, muted, true)
    text(index && !row.count ? '—' : value, x + 10, 535, 13, index === 1 ? mint : ink, true)
  })
  const monthly = data.points.length === 12
  const deficits = shortfalls(data)
  text(monthly ? 'Monthly breakdown' : 'Daily breakdown', 30, 573, 13, ink, true)
  const split = data.points.length > 12
  const perColumn = split ? Math.ceil(data.points.length / 2) : data.points.length
  const stride = Math.min(22, 190 / perColumn)
  const w = split ? 259 : 535
  data.points.forEach((point, i) => {
    const x = i < perColumn ? 30 : 306
    const y = 609 + (i % perColumn) * stride
    const positions = [x + 7, x + w * .45, x + w * .69, x + w - 7]
    if (i % perColumn === 0) {
      box(x, 581, w, 17, tint)
      const labels = [monthly ? 'Month' : 'Day', 'Steps', 'Misses', 'Steps short']
      labels.forEach((label, j) => text(label, positions[j]!, 593, 8, purple, true, 60, j > 0))
    }
    if (i % perColumn % 2 === 0) box(x, y - 9, w, stride)
    const deficit = deficits[i]!
    const values = [point.detail, num(point.total), String(point.misses), num(deficit)]
    values.forEach((value, j) => text(j && !point.count ? '—' : value, positions[j]!, y, 8.5,
      j === 3 && deficit ? orange : ink, j === 1, 61, j > 0))
  })
}

export function shortfalls(data: Report) {
  const totals = data.points.map(() => 0)
  const start = Date.parse(data.start)
  for (const day of data.rows[0]!.missedDays) {
    const index = totals.length === 12 ? Number(day.date.slice(5, 7)) - 1
      : (Date.parse(day.date) - start) / 86400000
    totals[index] = totals[index]! + day.shortfall
  }
  return totals
}
