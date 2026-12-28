import { afterEach, expect, test, vi } from 'vitest'
import { key, load, saveStore } from './localTeams'

const data = {
  active: 't',
  teams: [{ id: 't', name: 'Walkers', members: [
    { id: 'm', name: 'Sam', goal: 8000, steps: { '2026-02-01': 0 } },
  ] }],
}

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

test('reads existing v1 snapshots and preserves a recorded zero through saves', () => {
  localStorage.setItem('walk-pack.v1', JSON.stringify(data, null, 2))
  const previous = load()!
  expect(previous.data).toEqual(data)
  const result = saveStore(previous, data)
  expect(result).toEqual({ status: 'saved', snapshot: load() })
  expect(load()?.data).toEqual(data)
})

test('a stale write cannot erase a newer record', () => {
  const previous = load()!
  expect(saveStore(previous, data).status).toBe('saved')
  expect(saveStore(previous, previous.data).status).toBe('conflict')
  expect(load()?.data).toEqual(data)
})

test('a failed write leaves the previous snapshot readable', () => {
  localStorage.setItem(key, JSON.stringify(data))
  const previous = load()!
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Quota exceeded') })
  expect(saveStore(previous, { ...data, active: 'new', teams: [{ id: 'new', name: 'New', members: [] }] }).status)
    .toBe('unavailable')
  expect(load()).toEqual(previous)
})
