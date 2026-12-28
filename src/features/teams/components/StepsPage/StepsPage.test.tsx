import type { Team } from '../../../../shared/types'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { StepsPage } from './StepsPage'

function openLog() {
  const team: Team = {
    id: 'hike',
    name: 'Hikers',
    members: [
      { id: 'a', name: 'Asha', goal: 7000, steps: { '2026-12-31': 8800 } },
      { id: 'b', name: 'Bob', goal: 5000, steps: {} },
    ],
  }
  const onSave = vi.fn()
  const onDirtyChange = vi.fn()
  const { unmount } = render(<StepsPage team={team} day="2026-12-31" onSave={onSave}
    onDirtyChange={onDirtyChange} onImport={vi.fn()} />)
  return {
    team, onSave, onDirtyChange, unmount,
    asha: screen.getByLabelText('Asha'),
    bob: screen.getByLabelText('Bob'),
    save: screen.getByRole('button', { name: 'Save steps' }),
  }
}

test('preserves edits while navigating dates and distinguishes zero from unreported', () => {
  const { team, asha, bob, save, onSave } = openLog()
  expect(asha).toHaveValue('8800')
  expect(bob).toHaveValue('')
  expect(save).toBeDisabled()
  fireEvent.change(asha, { target: { value: '0' } })
  fireEvent.click(screen.getByRole('button', { name: 'Next day' }))
  expect(screen.getByLabelText('Entry date')).toHaveValue('2027-01-01')
  expect(asha).toHaveValue('')
  fireEvent.change(bob, { target: { value: '5250' } })
  fireEvent.click(save)
  expect(onSave.mock.calls[0]?.[0].members.map(({ steps }: typeof team.members[number]) => steps))
    .toEqual([{ '2026-12-31': 0 }, { '2027-01-01': 5250 }])
  expect(onSave.mock.calls[0]?.[1]).toBe('2027-01-01')
  expect(team.members[0]?.steps).toEqual({ '2026-12-31': 8800 })
})

test('prevents invalid entries on hidden dates and lets the user return to the error', () => {
  const { bob, save } = openLog()
  fireEvent.change(bob, { target: { value: '-4' } })
  fireEvent.click(screen.getByRole('button', { name: 'Previous day' }))
  expect(save).toBeDisabled()
  expect(screen.getByRole('alert')).toHaveTextContent('2026-12-31')
  fireEvent.click(screen.getByRole('button', { name: 'Go to entry' }))
  expect(bob).toHaveValue('-4')
  fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
  expect(screen.queryByRole('alert')).toBeNull()
  expect(bob).toHaveValue('')
})

test('asks before clearing saved data', () => {
  const { asha, save, onSave } = openLog()
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  try {
    fireEvent.change(asha, { target: { value: '' } })
    fireEvent.click(save)
    expect(onSave).not.toHaveBeenCalled()
    fireEvent.click(save)
    expect(onSave.mock.calls[0]?.[0].members[0].steps).toEqual({})
  } finally {
    confirm.mockRestore()
  }
})

test('protects pending edits on navigation and removes the guard after leaving', () => {
  const { asha, onDirtyChange, unmount } = openLog()
  expect(onDirtyChange).toHaveBeenLastCalledWith(false)
  fireEvent.change(asha, { target: { value: '4200' } })
  expect(onDirtyChange).toHaveBeenLastCalledWith(true)
  expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(false)
  unmount()
  expect(onDirtyChange).toHaveBeenLastCalledWith(false)
  expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(true)
})

test('never keeps a numerically unchanged entry as a hidden pending edit', () => {
  const { asha, bob, save, onDirtyChange } = openLog()
  fireEvent.change(asha, { target: { value: '08800' } })
  expect(save).toBeDisabled()
  expect(onDirtyChange).toHaveBeenLastCalledWith(false)
  expect(asha).toHaveValue('8800')
  fireEvent.change(bob, { target: { value: '00' } })
  expect(save).toBeEnabled()
  expect(onDirtyChange).toHaveBeenLastCalledWith(true)
})
