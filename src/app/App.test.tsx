import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { App } from './App'

test('identifies the app and its purpose on launch', () => {
  render(<App />)
  expect(screen.getByRole('heading', { level: 1, name: 'Walk Pack' })).toBeVisible()
  expect(screen.getByText('Team step reports')).toBeVisible()
})
