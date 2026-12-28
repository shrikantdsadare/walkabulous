import { useRef, useState } from 'react'
import type { Team } from '../../../shared/types'
import { prepareImport } from '../utils/importReport'

export function useImport(team: Team) {
  const request = useRef(0)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [preview, setPreview] = useState<ReturnType<typeof prepareImport>>()

  async function load(file: File) {
    const current = ++request.current
    setPending(true)
    setError('')
    setPreview(undefined)
    try {
      if (!/\.csv$/i.test(file.name) || file.size > 1024 * 1024) {
        throw new Error('Choose a CSV file up to 1 MB.')
      }
      const text = await file.text()
      if (current === request.current) setPreview(prepareImport(text, team))
    } catch (error) {
      if (current === request.current) {
        setError(error instanceof Error ? error.message : 'Unable to read the report.')
      }
    } finally {
      if (current === request.current) setPending(false)
    }
  }

  return { error, pending, preview, load }
}
