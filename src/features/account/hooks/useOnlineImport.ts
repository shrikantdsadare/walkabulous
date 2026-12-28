import { useEffect, useState } from 'react'
import type { Team } from '../../../shared/types'
import type { ImportCommit, ImportInput, ImportPreview, ImportResult } from '../../../shared/imports'
import { parseCsvFile } from '../../reports'
import { RequestError, type Roster } from '../services/roster'
import { reconcile } from '../utils/imports'
import type { useAccount } from './useAccount'

export type ImportProps = {
  team: Roster
  account: ReturnType<typeof useAccount>
  close: () => void
  readLocalTeams?: () => Team[]
  done: (team: Roster, result: ReturnType<typeof reconcile>) => void
}

export function useOnlineImport({ account, readLocalTeams, team, done }: ImportProps) {
  const [input, setInput] = useState<ImportInput>()
  const [preview, setPreview] = useState<ImportPreview>()
  const [local, setLocal] = useState<Team[]>()
  const [label, setLabel] = useState('')
  const [error, setError] = useState('')
  const [stale, setStale] = useState(false)
  const [checked, setChecked] = useState(false)
  const [pending, setPending] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const busy = pending || account.locked

  const awaitingReceipt = uncertain || (pending && !!preview)
  useEffect(() => {
    if (!awaitingReceipt) return
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [awaitingReceipt])

  function reset() {
    setInput(undefined)
    setPreview(undefined)
    setLabel('')
    setLocal(undefined)
    setError('')
    setStale(false)
    setChecked(false)
    setUncertain(false)
  }

  function listLocal() {
    try {
      const teams = readLocalTeams?.().filter(t => t.members.length) ?? []
      if (teams.length) setLocal(teams)
      else setError('No local teams with members were found. Sample walkers stay local, even after edits.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Local teams could not be read. Check your browser storage.')
    }
  }

  function chooseLocal(id: string) {
    const selected = local?.find(t => t.id === id)
    if (!selected) return
    const rows = selected.members.map(({ name, steps, goal }) => ({ name, steps, goal }))
    setLabel(selected.name)
    setInput({ revision: team.revision, source: 'local', rows })
  }

  async function chooseFile(file: File) {
    setPending(true)
    setError('')
    try {
      const { rows, skipped } = await parseCsvFile(file)
      setLabel(file.name + (skipped ? ` · ${skipped} rows without steps skipped` : ''))
      setInput({ revision: team.revision, source: 'csv', rows })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to read CSV.')
    } finally {
      setPending(false)
    }
  }

  async function submit() {
    if (busy || !input) return
    setError('')
    setPending(true)
    try {
      if (stale) {
        const latest = await account.importRequest<Roster>('refresh')
        account.replaceTeam(latest)
        setInput({ ...input, revision: latest.revision })
        setStale(false)
      } else if (!preview) {
        setPreview(await account.importRequest<ImportPreview>('preview', input))
      } else {
        const body: ImportCommit = { ...input, token: preview.token }
        const result = await account.importRequest<ImportResult>('commit', body)
        const receipt = reconcile(input.rows, preview, result)
        if (input.source === 'local') {
          receipt.message += ' Local data kept.'
          if (receipt.retained) {
            const noun = receipt.retained === 1 ? 'goal' : 'goals'
            receipt.message += ` ${receipt.retained} differing ${noun} kept only locally. Existing online goals preserved.`
          }
        }
        done(result.team, receipt)
      }
    } catch (e) {
      if (e instanceof RequestError && (e.status === 409 || e.status === 412)) {
        setPreview(undefined)
        setChecked(false)
        setUncertain(false)
        setStale(true)
        setError('Your team changed or the preview expired. Refresh and review a new preview before importing.')
      } else if (preview && (!(e instanceof RequestError) || e.status >= 500)) {
        setUncertain(true)
        setError('The result is unknown. Retry this same import to check the receipt safely.')
      } else {
        setError(e instanceof RequestError ? e.message : 'Could not connect. Please try again.')
      }
    } finally {
      setPending(false)
    }
  }

  return { input, preview, label, local, error, busy, checked, setChecked, reset, listLocal,
    chooseFile, chooseLocal, submit, stale, uncertain }
}
