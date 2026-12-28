import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { ImportReport } from './ImportReport'

const team = {
  id: 'a', name: 'Group A',
  members: [{ id: 'b', name: 'Rohit', goal: 5000, steps: { '2026-04-30': 15 } }],
}

function chooseCSV(text: string) {
  const file = { name: 'sample.csv', size: text.length, text: async () => text }
  fireEvent.change(screen.getByLabelText('Choose CSV file'), { target: { files: [file] } })
}

test('requires confirmation to overwrite steps after a preview', async () => {
  const save = vi.fn()
  render(<ImportReport onCreate={vi.fn()} team={team} onSave={save} onClose={vi.fn()} />)
  expect(screen.getByRole('button', { name: 'Import steps' })).toBeDisabled()
  chooseCSV('First Name,2026-04-30\nRohit,7\nSunny,4')
  expect(await screen.findByRole('alert')).toHaveTextContent('replace 1 existing daily count')
  expect(screen.getByText('Sunny')).toBeVisible()
  expect(screen.getByText('Matched')).toBeVisible()
  expect(save).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Replace & import' }))
  expect(save).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }), '2026-04-30')
})

test('invalid replacement clears the last valid preview and allows cancellation', async () => {
  const save = vi.fn()
  const cancel = vi.fn()
  render(<ImportReport onCreate={vi.fn()} team={team} onSave={save} onClose={cancel} />)
  chooseCSV('First Name,2026-04-30\nSunny,7')
  expect(await screen.findByText('Sunny')).toBeVisible()
  chooseCSV('Invalid CSV')
  expect(await screen.findByRole('alert')).toHaveTextContent('header')
  expect(screen.queryByText('Sunny')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Import steps' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(cancel).toHaveBeenCalledTimes(1)
  expect(save).not.toHaveBeenCalled()
})

test('rejects oversized reports before reading their contents', async () => {
  const text = vi.fn()
  const file = { name: 'large.csv', size: 1024 * 1024 + 1, text }
  render(<ImportReport onCreate={vi.fn()} team={team} onSave={vi.fn()} onClose={vi.fn()} />)
  fireEvent.change(screen.getByLabelText('Choose CSV file'), { target: { files: [file] } })
  expect(await screen.findByRole('alert')).toHaveTextContent('up to 1 MB')
  expect(text).not.toHaveBeenCalled()
})
