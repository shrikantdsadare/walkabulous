export function getDayColumns(headers: readonly string[]) {
  return headers.flatMap((header, index) => {
    const day = header.trim()
    if (day.startsWith('0000-') || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return []

    const timestamp = Date.parse(day)
    if (!Number.isFinite(timestamp)) return []
    if (new Date(timestamp).toISOString().slice(0, 10) !== day) return []

    return [{ day, index }]
  })
}
