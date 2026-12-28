import { Modal } from '../../../../shared/components/Modal/Modal'
import type { useAccount } from '../../hooks/useAccount'
import type { Edit } from '../../services/roster'
import s from './RosterEditor.module.css'

type Props = { edit: Edit, account: ReturnType<typeof useAccount> }

export function RosterEditor({ edit, account }: Props) {
  const { team, busy, error, submit, open, conflict } = account
  const member = typeof edit === 'object' ? edit : undefined
  const title = typeof edit === 'string' ? edit : 'Edit member'
  const isTeam = edit === 'Create team' || edit === 'Rename team'
  const latest = team?.members.find(item => item.id === member?.id)
  const action = conflict === 'stale' ? 'Refresh' : conflict === 'review' ? 'Save my changes' : 'Save'
  const close = () => open(null)

  return (
    <Modal close={close} title={title}>
      <form className={s.form} onSubmit={event => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        void submit(String(data.get('name')), Number(data.get('goal')))
      }}>
        <h2>{title}</h2>
        <label>
          {isTeam ? 'Team name' : 'Full name'}
          <input name="name" required pattern=".*\S.*" maxLength={isTeam ? 40 : 80}
            defaultValue={edit === 'Rename team' ? team?.name : member?.name} />
        </label>
        {!isTeam && <label>
          Daily step goal
          <input name="goal" type="number" min="1" max="999999" required
            inputMode="numeric" defaultValue={member?.goal ?? 10000} />
        </label>}
        {conflict === 'review' && team && <section role="status" className={s.review}>
          <strong>Latest team · {team.name}</strong>
          {latest && <p>{latest.name} · Daily goal {latest.goal.toLocaleString('en-IN')}</p>}
          {edit === 'Add member' && <p>{team.members.map(item => item.name).join(', ')}</p>}
          <p>Compare these details with your draft before saving.</p>
        </section>}
        {error && <p role="alert">{error}</p>}
        <div>
          <button type="button" className="secondary" onClick={close} disabled={busy}>Cancel</button>
          <button className="primary" disabled={busy}>{busy ? 'Please wait…' : action}</button>
        </div>
      </form>
    </Modal>
  )
}
