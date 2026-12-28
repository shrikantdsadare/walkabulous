import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { useTheme } from './useTheme'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
})

test('starts with device preference and remembers explicit choice across visits', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const view = renderHook(useTheme)
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(localStorage.length).toBe(0)
  act(() => view.result.current.toggle())
  expect(document.documentElement.dataset.theme).toBe('light')
  view.unmount()
  const second = renderHook(useTheme)
  expect(second.result.current.next).toBe('dark')
  act(() => second.result.current.toggle())
  expect(localStorage.getItem('walk-pack.theme')).toBe('dark')
})

test('toggle still works with blocked storage', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error() })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error() })
  const { result } = renderHook(useTheme)
  expect(result.current.next).toBe('dark')
  act(() => result.current.toggle())
  expect(document.documentElement.dataset.theme).toBe('dark')
})
