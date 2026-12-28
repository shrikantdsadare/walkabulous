import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { AccountApp } from './AccountApp'

const team = { id: 'one', name: 'Hikers', revision: 3, members: [] }
const walker = { id: 'two', name: 'Uma', goal: 9000, steps: {} }

function setup(...responses: Response[]) {
  const fetch = vi.fn()
  for (const response of responses) fetch.mockResolvedValueOnce(response)
  vi.stubGlobal('fetch', fetch)
  render(<AccountApp/>)
  return fetch
}

const ok = (data: unknown) => Response.json(data)
const session = () => ok({ signedIn: true, sessionTag: 'session-a' })
const click = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }))

function save(name: string, goal?: number) {
  const dialog = within(screen.getByRole('dialog'))
  fireEvent.change(dialog.getByRole('textbox'), { target: { value: name } })
  if (goal) fireEvent.change(dialog.getByRole('spinbutton'), { target: { value: String(goal) } })
  fireEvent.click(dialog.getByRole('button', { name: 'Save' }))
}

afterEach(() => vi.unstubAllGlobals())

test('signed-out visitors can sign in or open the separate local dashboard', async () => {
  const fetch = setup(ok({ signedIn: false }))
  expect(await screen.findByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/api/v1/login')
  expect(screen.getByRole('link', { name: 'local dashboard' })).toHaveAttribute('href', '/')
  expect(fetch).toHaveBeenCalledTimes(1)
})

test('creates an online team, adds a walker, edits their goal and signs out', async () => {
  const fetch = setup(session(), ok({ teams: [] }), ok(team),
    ok({ ...team, revision: 4, members: [walker] }),
    ok({ ...team, revision: 5, members: [{ ...walker, goal: 8100 }] }),
    new Response(null, { status: 204 }))
  await click('Create team')
  save('Hikers')
  await click('Add member')
  save('Uma', 9000)
  await click('Edit Uma')
  save('Uma', 8100)
  expect(await screen.findByText('8,100')).toBeVisible()
  expect(fetch).toHaveBeenNthCalledWith(5, '/api/v1/teams/one/walkers/two', expect.objectContaining({
    method: 'PATCH', body: JSON.stringify({ name: 'Uma', revision: 4, goal: 8100 }),
  }))
  await click('Sign out')
  expect(await screen.findByRole('link', { name: 'Sign in' })).toBeVisible()
  expect(screen.queryByText('Uma')).toBeNull()
  for (const [, init] of fetch.mock.calls.slice(1)) expect(init.headers['X-Session-Tag']).toBe('session-a')
  for (const [, init] of fetch.mock.calls.slice(2)) expect(init.headers['X-Walk-Pack']).toBe('1')
})

test('preserves the draft until the latest team details are reviewed', async () => {
  const fetch = setup(session(), ok({ teams: [team, { ...team, id: 'b', name: 'Walkers' }] }),
    Response.json({ error: 'stale' }, { status: 412 }),
    ok({ teams: [{ ...team, id: 'b', name: 'Updated walkers', revision: 7 }] }),
    ok({ ...team, id: 'b', name: 'Morning crew', revision: 8 }))
  fireEvent.change(await screen.findByRole('combobox'), { target: { value: 'b' } })
  await click('Rename team')
  save('Morning crew')
  expect(await screen.findByRole('alert')).toHaveTextContent('Refresh')
  await click('Refresh')
  expect(await screen.findByRole('status')).toHaveTextContent('Updated walkers')
  expect(screen.getByRole('textbox')).toHaveValue('Morning crew')
  expect(fetch).toHaveBeenCalledTimes(4)
  await click('Save my changes')
  expect(await screen.findByRole('option', { name: 'Morning crew' })).toBeVisible()
  expect(fetch).toHaveBeenLastCalledWith('/api/v1/teams/b', expect.objectContaining({
    method: 'PATCH', body: JSON.stringify({ name: 'Morning crew', revision: 7 }),
  }))
})

test('drops account data when the session expires', async () => {
  setup(session(), ok({ teams: [team] }), Response.json({ error: 'expired' }, { status: 401 }))
  await click('Add member')
  save('Uma', 9000)
  expect(await screen.findByRole('alert')).toHaveTextContent('expired')
  expect(screen.queryByRole('combobox')).toBeNull()
})

test('clears the roster when returning to a different session', async () => {
  setup(session(), ok({ teams: [team] }), ok({ signedIn: true, sessionTag: 'session-b' }))
  await click('Add member')
  fireEvent(window, new Event('focus'))
  expect(await screen.findByRole('link', { name: 'Sign in' })).toBeVisible()
  expect(screen.queryByRole('dialog')).toBeNull()
})

test.each([null, 'session-b'])('clears account on another tab’s session event %s', async tag => {
  const postMessage = vi.fn()
  let receive: (message: {data: string | null}) => void
  vi.stubGlobal('BroadcastChannel', class {
    postMessage = postMessage
    close = vi.fn()
    set onmessage(handler: typeof receive) { receive = handler }
  })
  setup(session(), ok({ teams: [team] }))
  await click('Rename team')
  expect(postMessage).toHaveBeenCalledWith('session-a')
  act(() => receive({ data: 'session-a' }))
  expect(screen.getByRole('dialog')).toBeVisible()
  act(() => receive({ data: tag }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.queryByRole('combobox')).toBeNull()
})

const day = '2026-09-10'
const tracked = { ...team, members: [{ ...walker, steps: { [day]: 1800 } }] }

test('online dashboard patches the whole team goal and shows saved steps without CSV import', async () => {
  const fetch = setup(session(), ok({ teams: [tracked] }),
    ok({ ...tracked, revision: 4, members: [{ ...tracked.members[0], goal: 5000 }] }))
  await click('Set daily goal')
  expect(screen.queryByText('Import CSV')).toBeNull()
  fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '5000' } })
  await click('Save goal')
  await screen.findByText('Team overview')
  expect(fetch).toHaveBeenLastCalledWith('/api/v1/teams/one/goals', expect.objectContaining({
    method: 'PATCH', body: JSON.stringify({ revision: 3, walkerId: null, goal: 5000 }),
  }))
})

test('reviews a conflicting online step before explicitly saving the retained zero', async () => {
  const updated = (steps: number) => ({ ...tracked, revision: 4, members: [{ ...walker, steps: { [day]: steps } }] })
  const fetch = setup(session(), ok({ teams: [tracked] }), Response.json({ error: 'stale' }, { status: 412 }),
    ok({ teams: [updated(700)] }), ok(updated(0)))
  await click('Step log')
  fireEvent.change(screen.getByLabelText('Uma'), { target: { value: '0' } })
  expect(screen.getByRole('button', { name: 'Create team' })).toBeDisabled()
  await click('Save steps')
  const review = await screen.findByRole('dialog', { name: 'Review changes' })
  expect(within(review).getByText('700')).toBeVisible()
  await click('Return to draft')
  expect(screen.getByLabelText('Uma')).toHaveValue('0')
  expect(fetch).toHaveBeenCalledTimes(4)
  await click('Save steps')
  await screen.findByText('Team overview')
  expect(fetch).toHaveBeenLastCalledWith('/api/v1/teams/one/entries', expect.objectContaining({
    method: 'PATCH', headers: expect.objectContaining({ 'X-Session-Tag': 'session-a' }),
    body: JSON.stringify({ revision: 4, entries: [{ walkerId: walker.id, date: day, steps: 0 }] }),
  }))
})

test('a transient session check failure protects the draft until the same session returns', async () => {
  setup(session(), ok({ teams: [tracked] }), Response.json({}, { status: 503 }), session())
  await click('Step log')
  fireEvent.change(screen.getByLabelText('Uma'), { target: { value: '3456' } })
  fireEvent(window, new Event('focus'))
  await click('Retry connection')
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(screen.getByLabelText('Uma')).toHaveValue('3456')
})

test('a late conflict response cannot display private details over a paused session', async () => {
  let resolve!: (response: Response) => void
  const conflict = new Promise<Response>(done => { resolve = done })
  const fetch = setup(session(), ok({ teams: [tracked] }))
  fetch.mockReturnValueOnce(conflict)
    .mockResolvedValueOnce(Response.json({}, { status: 503 }))
    .mockResolvedValueOnce(ok({ teams: [{ ...tracked, revision: 4 }] }))
    .mockResolvedValueOnce(session())
  await click('Step log')
  fireEvent.change(screen.getByLabelText('Uma'), { target: { value: '3456' } })
  await click('Save steps')
  fireEvent(window, new Event('focus'))
  await screen.findByRole('dialog', { name: 'Session paused' })
  await act(async () => resolve(Response.json({}, { status: 412 })))
  expect(screen.queryByRole('dialog', { name: 'Review changes' })).toBeNull()
  await click('Retry connection')
  expect(await screen.findByRole('dialog', { name: 'Review changes' })).toBeVisible()
})
