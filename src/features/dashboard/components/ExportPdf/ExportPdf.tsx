import { useEffect, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import type { Team } from '../../../../shared/types'
import type { Period } from '../../utils/metrics'
import s from './ExportPdf.module.css'

interface Props {
  team: Team
  day: string
  period: Period
  filtered: boolean
}

export function ExportPdf({ team, day, period, filtered }: Props) {
  const [status, setStatus] = useState<'idle' | 'busy' | 'failed'>('idle')
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [team.id])
  const busy = status === 'busy'

  async function download() {
    if (busy) return
    const task = new AbortController()
    active.current = task
    setStatus('busy')
    try {
      const { downloadReport } = await import('../../utils/pdf/downloadReport')
      await downloadReport(team, day, period, task.signal)
      setStatus('idle')
    } catch {
      if (!task.signal.aborted) setStatus('failed')
    }
  }

  return <>
    <button className="secondary" type="button" disabled={busy} aria-busy={busy}
      title="Export the team and every member for this period" onClick={download}>
      <Download size={17}/>
      {busy ? 'Exporting…' : filtered ? 'Export team PDF' : 'Export PDF'}
    </button>
    {status === 'failed' && <p className={s.error} role="alert">
      Couldn’t create the PDF. Please try again.
    </p>}
  </>
}
