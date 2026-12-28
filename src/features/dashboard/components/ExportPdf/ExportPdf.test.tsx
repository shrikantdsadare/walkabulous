import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { Dashboard } from '../Dashboard'
import { ExportPdf } from './ExportPdf'

const downloadReport = vi.hoisted(() => vi.fn())
vi.mock('../../utils/pdf/downloadReport', () => ({ downloadReport }))
afterEach(() => { downloadReport.mockReset() })

const day = '2026-01-19'
const team = {
  id: 't', name: 'Walkers',
  members: ['Ali', 'Lila'].map(name => ({ name, id: name, goal: 8000, steps: { [day]: 2000 } })),
}

test('exports the entire team for the selected month even when viewing a single member', async () => {
  render(<Dashboard team={team} day={day} onLog={vi.fn()} onMembers={vi.fn()}
    onSaveGoal={vi.fn()} saveError="" onDay={vi.fn()}/>)
  fireEvent.change(screen.getByLabelText('Filter by member'), { target: { value: 'Lila' } })
  fireEvent.click(screen.getByRole('button', { name: 'Month' }))
  const button = screen.getByRole('button', { name: 'Export team PDF' })
  fireEvent.click(button)
  await waitFor(() => expect(downloadReport).toHaveBeenCalledWith(team, day, 'Month', expect.any(AbortSignal)))
  await waitFor(() => expect(button).toBeEnabled())
})

test('prevents duplicate exports and allows a retry after a failure', async () => {
  downloadReport.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(undefined)
  render(<ExportPdf team={team} day={day} period="Year" filtered={false}/>)
  const button = screen.getByRole('button', { name: 'Export PDF' })
  fireEvent.click(button)
  expect(button).toBeDisabled()
  fireEvent.click(button)
  expect(await screen.findByRole('alert')).toHaveTextContent('try again')
  expect(downloadReport).toHaveBeenCalledTimes(1)
  fireEvent.click(button)
  await waitFor(() => expect(button).toBeEnabled())
  expect(downloadReport).toHaveBeenCalledTimes(2)
  expect(screen.queryByRole('alert')).toBeNull()
})
