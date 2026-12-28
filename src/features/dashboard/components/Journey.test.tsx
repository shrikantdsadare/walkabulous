import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { Journey } from './Journey'

test('the postcard follows the destination and disappears without steps', () => {
  const { rerender } = render(<Journey km={180} period="Week"/>)
  expect(screen.getByText('Taj Mahal')).toBeVisible()
  expect(screen.getByRole('presentation')).toHaveAttribute('src', expect.stringContaining('agra.jpg'))
  rerender(<Journey km={120} period="Day"/>)
  expect(screen.getByText('Shaniwar Wada')).toBeVisible()
  expect(screen.getByRole('presentation')).toHaveAttribute('src', expect.stringContaining('pune.jpg'))
  rerender(<Journey km={0} period="Day"/>)
  expect(screen.queryByRole('figure')).toBeNull()
})
