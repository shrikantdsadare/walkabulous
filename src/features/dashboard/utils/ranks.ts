import type { Report } from './metrics'

export function ranks(rows: Report['rows']) {
  let place = 0
  return rows.map(({ count, misses, total }, index) => {
    if (!count) return '—'
    const previous = rows[index - 1]
    if (previous?.misses !== misses || previous.total !== total) place = index + 1
    return place
  })
}
