import { useEffect, useRef, useState } from 'react'
import s from './SessionLock.module.css'

export function SessionLock({ retry }: { retry: () => Promise<void> }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [pending, setPending] = useState(false)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return <dialog ref={ref} className={s.lock} aria-label="Session paused"
    onCancel={event => event.preventDefault()}>
    <h2>Connection interrupted</h2>
    <p>Your work is hidden until we can verify your session. Keep this tab open to preserve edits.</p>
    <button className="primary" disabled={pending} onClick={() => {
      setPending(true)
      void retry().finally(() => setPending(false))
    }}>{pending ? 'Checking…' : 'Retry connection'}</button>
  </dialog>
}
