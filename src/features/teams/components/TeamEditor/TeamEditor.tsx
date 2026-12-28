import { useState } from 'react'
import { Modal } from '../../../../shared/components/Modal/Modal'
import type { TeamPageProps } from '../../types'
import { updateRoster, type Edit } from '../../utils/roster'
import css from './TeamEditor.module.css'

type Props = Pick<TeamPageProps, 'team' | 'teamNames' | 'onSave'> & {
  edit: Edit
  onClose: () => void
}

export function TeamEditor({ edit, team, teamNames = [], onSave, onClose }: Props) {
  const [error, setError] = useState('')
  const member = typeof edit === 'object' ? edit : undefined
  const rename = edit === 'rename'
  const title = rename ? 'Rename team' : member ? 'Edit member' : 'Add member'

  return (
    <Modal close={onClose} title={title}>
      <form className={css.editor} onSubmit={event => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        const result = updateRoster(team, teamNames, edit, String(data.get('name')), Number(data.get('goal')))
        if (typeof result === 'string') return setError(result)
        onSave(result)
        onClose()
      }}>
        <h2>{title}</h2>
        <label>
          {rename ? 'Team name' : 'Full name'}
          <input name="name" required maxLength={rename ? 40 : 80}
            defaultValue={rename ? team.name : member?.name} />
        </label>
        {!rename && (
          <>
            <p>Match the name on the CSV so future imports update the right person.</p>
            <label>
              Daily step goal
              <input name="goal" type="number" inputMode="numeric" min="1" max="999999"
                defaultValue={member?.goal ?? 10000} required />
            </label>
          </>
        )}
        {error && <p role="alert" className={css.error}>{error}</p>}
        <div className={css.actions}>
          <button className="secondary" type="button" onClick={onClose}>Cancel</button>
          <button className="primary" type="submit">{edit === 'add' ? 'Add member' : 'Save changes'}</button>
        </div>
      </form>
    </Modal>
  )
}
