export function normalizeName(name: string) {
  return name.trim().replace(/\s+/g, ' ').normalize('NFC').toLowerCase()
}
