import { useLayoutEffect, useState } from 'react'

type Theme = 'light' | 'dark'
const storageKey = 'walk-pack.theme'

function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved === 'dark' || saved === 'light') return saved
  } catch {
    // Storage may be blocked in private browsing.
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function useTheme() {
  const [theme, setTheme] = useState(initialTheme)
  const next = theme === 'dark' ? 'light' : 'dark'

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    return () => { delete document.documentElement.dataset.theme }
  }, [theme])

  function toggle() {
    setTheme(next)
    try {
      localStorage.setItem(storageKey, next)
    } catch {
      // Keep this session usable even if the preference cannot persist.
    }
  }

  return { next, toggle }
}
