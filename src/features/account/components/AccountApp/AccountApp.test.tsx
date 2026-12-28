import { act, fireEvent, render, screen, within } from '@testing-library/react'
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
