import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from './App'
import { key } from './utils/teams'

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
  const team = {
    id: 'team', name: 'Hill walkers',
    members: [
      {
        id: 'a', name: 'Asha', goal: 5000,
        steps: {
          '2025-12-31': 1000,
          '2026-04-30': 3000,
          '2026-05-01': 4000,
          '2026-05-04': 0,
          '2026-05-10': 5000,
        },
      },
      { id: 'b', name: 'Bea', goal: 5000, steps: { '2026-05-10': 4500 } },
      { id: 'c', name: 'Cai', goal: 5000, steps: {} },
    ],
  }
  localStorage.setItem(key, JSON.stringify({ active: team.id, teams: [team] }))
})

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.removeItem(key)
})

function misses(name: string) {
  const row = screen.getByRole('button', { name: 'View ' + name }).closest('tr')!
  return row.cells[2]!.textContent
}

function saveGoal(memberId: string, goal: number) {
  fireEvent.click(screen.getByRole('button', { name: 'Set daily goal' }))
  const dialog = within(screen.getByRole('dialog'))
  fireEvent.change(dialog.getByRole('combobox', { name: 'Apply to' }), { target: { value: memberId } })
  fireEvent.change(dialog.getByLabelText('Daily step goal'), { target: { value: String(goal) } })
  fireEvent.click(dialog.getByRole('button', { name: 'Save goal' }))
  expect(screen.queryByRole('dialog')).toBeNull()
}

test('misses count recorded zeroes but exclude absent days and exact goal hits', () => {
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: 'Week' }))
  expect(misses('Asha')).toBe('1')
  expect(misses('Cai')).toBe('—')
  fireEvent.click(screen.getByRole('button', { name: 'Month' }))
  expect(misses('Asha')).toBe('2')
  fireEvent.click(screen.getByRole('button', { name: 'Year' }))
  expect(misses('Asha')).toBe('3')
})

test('a member goal recalculates the selected month and survives a reload', () => {
  const view = render(<App />)
  fireEvent.click(screen.getByRole('button', { name: 'Month' }))
  saveGoal('a', 4000)
  expect(screen.getByRole('button', { name: 'Month' })).toHaveAttribute('aria-pressed', 'true')
  expect(misses('Asha')).toBe('1')
  expect(misses('Bea')).toBe('1')
  view.unmount()
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: 'Month' }))
  expect(misses('Asha')).toBe('1')
  expect(misses('Bea')).toBe('1')
})

test('the team-wide goal updates every member, including those without entries', () => {
  render(<App />)
  saveGoal('', 4500)
  expect(misses('Bea')).toBe('0')
  expect(misses('Cai')).toBe('—')
  const saved = JSON.parse(localStorage.getItem(key)!)
  expect(saved.teams[0].members.map((member: { goal: number }) => member.goal)).toEqual([4500, 4500, 4500])
})
