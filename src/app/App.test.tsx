import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { App } from './App'

beforeEach(() => {
  localStorage.clear()
  window.scrollTo = vi.fn()
})

test('opens a sample team and filters the dashboard from its leaderboard', () => {
  render(<App />)
  expect(screen.getByRole('button', { name: 'WalkAbulous' })).toBeVisible()
  expect(screen.getByRole('heading', { level: 1, name: /Team overview/ })).toBeVisible()
  const metric = screen.getByText('Total steps', { selector: 'div' }).parentElement!
  const original = metric.textContent
  fireEvent.click(screen.getByRole('button', { name: 'View Ananya Rao' }))
  expect(metric.textContent).not.toBe(original)
  fireEvent.click(screen.getByText('Year'))
  expect(screen.getByText('Year')).toHaveAttribute('aria-pressed', 'true')
})

test('creates a separate team, persists the selection and switches back', () => {
  const view = render(<App />)
  fireEvent.click(screen.getByRole('button', { name: 'Create team' }))
  const dialog = within(screen.getByRole('dialog'))
  fireEvent.change(dialog.getByLabelText('Team name'), { target: { value: 'Early birds' } })
  fireEvent.click(dialog.getByRole('button', { name: 'Create team' }))
  expect(screen.queryByText('Ananya Rao')).toBeNull()
  view.unmount()
  render(<App />)
  expect(screen.getByText('Welcome to Early birds')).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: /Switch team/ }))
  fireEvent.click(screen.getByText(/Pace Setters/))
  expect(screen.getByRole('button', { name: 'View Ananya Rao' })).toBeVisible()
})

test('protects newer team data written by a different tab', () => {
  render(<App />)
  const latest = JSON.stringify({ active: 'new', teams: [{ id: 'new', name: 'New', members: [] }] })
  localStorage.setItem('walk-pack.v1', latest)
  fireEvent.click(screen.getByRole('button', { name: /Switch team/ }))
  fireEvent.click(screen.getByRole('button', { name: /Pace Setters \(sample\)/ }))
  expect(screen.getByRole('alert')).toHaveTextContent('another tab')
  expect(localStorage.getItem('walk-pack.v1')).toBe(latest)
})

test('does not overwrite damaged records', () => {
  const broken = JSON.stringify({ active: 'a', teams: [{ id: 'a' }] })
  localStorage.setItem('walk-pack.v1', broken)
  render(<App />)
  expect(screen.getByRole('alert')).toHaveTextContent('Unable to load teams')
  expect(localStorage.getItem('walk-pack.v1')).toBe(broken)
})

test('day compares all walkers and member bars follow the chosen period', () => {
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: 'Day' }))
  const chart = () => within(screen.getByRole('group', { name: 'Steps by member' }))
  const walker = () => chart().getByRole('button', { name: /Ananya Rao/ })
  const day = walker().textContent
  fireEvent.click(walker())
  expect(walker()).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(screen.getByText('Month'))
  fireEvent.click(screen.getByText('By member'))
  expect(walker().textContent).not.toBe(day)
  expect(chart().getAllByRole('button')).toHaveLength(5)
  fireEvent.click(screen.getByText('Trend'))
  expect(screen.getByText('Step activity')).toBeVisible()
})
