import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { TeamPage } from './TeamPage'

const member = { id: 'a', name: 'Asha K', goal: 10000, steps: { '2026-09-11': 4500 } }
const team = { id: 'hike', name: 'Hikers', members: [member] }

function editRoster(label: string) {
  const onSave = vi.fn()
  render(<TeamPage team={team} day="2026-09-11" teamNames={['Hikers', 'Stars']}
    onSave={onSave} onImport={vi.fn()} />)
  fireEvent.click(screen.getByRole('button', { name: label }))
  return { onSave, editor: within(screen.getByRole('dialog')) }
}

test('adds a unique member and catches ambiguous names before saving', () => {
  const { editor, onSave } = editRoster('Add member')
  const name = editor.getByLabelText('Full name')
  const save = editor.getByRole('button', { name: 'Add member' })
  fireEvent.change(name, { target: { value: '  ASHA   k ' } })
  fireEvent.click(save)
  expect(onSave).not.toHaveBeenCalled()
  expect(editor.getByRole('alert')).toHaveTextContent('already in the team')
  fireEvent.change(name, { target: { value: 'Asha L' } })
  fireEvent.click(save)
  expect(onSave.mock.calls[0]?.[0].members[1]).toMatchObject({ name: 'Asha L', goal: 10000, steps: {} })
})

test('preserves historical records when changing a goal', () => {
  const { editor, onSave } = editRoster('Edit Asha K')
  fireEvent.change(editor.getByLabelText('Daily step goal'), { target: { value: '7000' } })
  fireEvent.click(editor.getByRole('button', { name: 'Save changes' }))
  expect(onSave).toHaveBeenCalledWith({ ...team, members: [{ ...member, goal: 7000 }] })
})

test('blocks conflicting team names', () => {
  const { editor, onSave } = editRoster('Rename team')
  const field = editor.getByLabelText('Team name')
  const save = editor.getByRole('button', { name: 'Save changes' })
  fireEvent.change(field, { target: { value: 'stars ' } })
  fireEvent.click(save)
  expect(editor.getByRole('alert')).toHaveTextContent('already in use')
  fireEvent.change(field, { target: { value: 'Trailblazers' } })
  fireEvent.click(save)
  expect(onSave).toHaveBeenCalledWith({ ...team, name: 'Trailblazers' })
})
