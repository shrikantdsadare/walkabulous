import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { AccountApp } from '../AccountApp/AccountApp'

const team = { id: 'online', name: 'Hill club', members: [], revision: 4 }
const row = { name: 'Ari', goal: 8000, steps: { '2026-02-03': 1300 } }
const local = { id: 'l', name: 'Early', members: [{ ...row, id: 'private-local-id' }] }
const summary = { total: 1300, added: 1, matched: 0, inserted: 1, replaced: 0, unchanged: 0 }
const preview = { token: 'test-token', summary, matches: [
  { name: 'Ari', walkerId: null, goal: 8000, changes: [] },
] }
const result = {
  team: { ...team, revision: 5, members: [{ ...row, id: 'online-id' }] },
  receipt: { ...summary, revision: 5 },
}
const click = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }))

async function setup() {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json({ signedIn: true, sessionTag: 'current' }))
    .mockResolvedValueOnce(Response.json({ teams: [team] }))
  const read = vi.fn(() => [local])
  vi.stubGlobal('fetch', fetch)
  render(<AccountApp readLocalTeams={read}/>)
  await click('Import CSV')
  expect(read).not.toHaveBeenCalled()
  return fetch
}

async function selectTeam() {
  await click('Copy a local team')
  fireEvent.change(screen.getByLabelText('Local team'), { target: { value: 'l' } })
}

afterEach(() => vi.unstubAllGlobals())

test('reviews the local selection before any upload and allows cancellation', async () => {
  const fetch = await setup()
  await selectTeam()
  expect(screen.getByText('Ari')).toBeVisible()
  await click('Cancel')
  expect(fetch).toHaveBeenCalledTimes(2)
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('confirms new names and retries the original token after a lost response', async () => {
  const fetch = await setup()
  fetch.mockResolvedValueOnce(Response.json(preview)).mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce(Response.json(result))
  await selectTeam()
  await click('Preview online')
  expect(await screen.findByRole('button', { name: 'Confirm import' })).toBeDisabled()
  expect(JSON.parse(fetch.mock.calls.at(-1)![1].body)).toEqual({ revision: 4, source: 'local', rows: [row] })
  expect(fetch).toHaveBeenLastCalledWith('/api/v1/teams/online/imports/preview', expect.objectContaining({
    headers: expect.objectContaining({ 'X-Session-Tag': 'current', 'X-Walk-Pack': '1' }),
  }))
  fireEvent.click(screen.getByRole('checkbox'))
  await click('Confirm import')
  await screen.findByRole('button', { name: 'Retry import' })
  expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(false)
  await click('Retry import')
  expect(await screen.findByRole('status')).toHaveTextContent('Import verified')
  expect(screen.getByText('Team overview')).toBeVisible()
  expect(fetch.mock.calls[3]).toEqual(fetch.mock.calls[4])
  expect(JSON.parse(fetch.mock.calls[4]![1].body).token).toBe(preview.token)
  expect(local.members[0]?.id).toBe('private-local-id')
})

test.each([409, 412])('requires a refreshed preview after %i', async status => {
  const fetch = await setup()
  fetch.mockResolvedValueOnce(Response.json(preview))
    .mockResolvedValueOnce(Response.json({ error: 'Changed' }, { status }))
    .mockResolvedValueOnce(Response.json({ teams: [{ ...team, revision: 8 }] }))
    .mockResolvedValueOnce(Response.json({ ...preview, token: 'fresh-token' }))
  await selectTeam()
  await click('Preview online')
  fireEvent.click(await screen.findByRole('checkbox'))
  await click('Confirm import')
  await click('Refresh team')
  await click('Preview online')
  expect(await screen.findByRole('checkbox')).not.toBeChecked()
  expect(JSON.parse(fetch.mock.calls.at(-1)![1].body).revision).toBe(8)
})

test('shows only parsed CSV data and previews daily replacements and existing goals', async () => {
  const fetch = await setup()
  fetch.mockResolvedValueOnce(Response.json({ ...preview,
    matches: [{ name: 'Ari', walkerId: 'a', goal: 7100,
      changes: [{ date: '2026-02-03', before: 19, after: 1300 }] }],
    summary: { ...summary, matched: 1, added: 0, inserted: 0, replaced: 1 },
  }))
  const file = new File([], 'steps.csv')
  file.text = async () => 'First Name,Daily Step Goal,2026-02-03\nAri,8000,1300'
  fireEvent.change(screen.getByLabelText('Choose a CSV report'), { target: { files: [file] } })
  await click('Preview online')
  expect(await screen.findByText(/keeping online goal 7100/)).toBeVisible()
  expect(screen.getByText(/19 → 1300/)).toBeInTheDocument()
  expect(JSON.parse(fetch.mock.calls.at(-1)![1].body)).toEqual({ revision: 4, source: 'csv', rows: [row] })
})

test('reports local goals that were not copied over existing goals', async () => {
  const fetch = await setup()
  const matched = { ...summary, matched: 1, added: 0 }
  const existing = { ...row, id: 'a', goal: 5000 }
  fetch.mockResolvedValueOnce(Response.json({ ...preview, summary: matched,
    matches: [{ name: row.name, walkerId: existing.id, goal: existing.goal, changes: [] }],
  })).mockResolvedValueOnce(Response.json({ receipt: { ...matched, revision: 5 },
    team: { ...team, revision: 5, members: [existing] },
  }))
  await selectTeam()
  await click('Preview online')
  await click('Confirm import')
  expect(await screen.findByRole('status')).toHaveTextContent('1 differing goal kept only locally')
})

test('downloadable sample produces the expected practice totals and excludes missing counts', async () => {
  await setup()
  const url = screen.getByRole('link', { name: 'Download sample CSV' }).getAttribute('href')!
  const file = new File([decodeURIComponent(url.split(',')[1]!)], 'sample.csv')
  fireEvent.change(screen.getByLabelText('Choose a CSV report'), { target: { files: [file] } })
  expect(await screen.findByText('2 members · 23,000 steps')).toBeVisible()
})
