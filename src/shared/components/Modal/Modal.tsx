import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import s from './Modal.module.css'

export function Modal({ children, close, title }: {
  children: ReactNode
  close: () => void
  title: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={title} className={s.modal} onCancel={event => {
      event.preventDefault()
      close()
    }}>
      <button className={s.close} aria-label="Close dialog" onClick={close}><X size={20}/></button>
      {children}
    </dialog>
  )
}
