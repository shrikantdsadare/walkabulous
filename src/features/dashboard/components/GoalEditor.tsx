import { useState } from 'react'
import type { Team } from '../../../shared/types'
import { Modal } from '../../../shared/components/Modal/Modal'
import { changeGoal, currentGoal } from '../utils/goals'
import s from './GoalEditor.module.css'

interface Props {
  team: Team
  initialPerson: string
  onSave: (team: Team, person: string, goal: number) => boolean | Promise<boolean>
  close: () => void
  error: string
}

export function GoalEditor({ team, initialPerson, onSave, close, error }: Props) {
  const [person, select] = useState(initialPerson)
  const [busy, setBusy] = useState(false)
  return <Modal title="Set daily goal" close={() => { if (!busy) close() }}>
    <form className={s.form} onSubmit={event => {
      event.preventDefault()
      if (busy) return
      const goal = Number(new FormData(event.currentTarget).get('goal'))
      const updated = changeGoal(team, person, goal)
      if (!updated) return
      const saved = onSave(updated, person, goal)
      if (typeof saved === 'boolean') {
        if (saved) close()
      } else {
        setBusy(true)
        void saved.then(success => { if (success) close() }).finally(() => setBusy(false))
      }
    }}>
      <h2>Set daily goal</h2>
      <label>Apply to
        <select disabled={busy} value={person} onChange={e => select(e.target.value)}>
          <option value="">All current members</option>
          {team.members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </label>
      <label>Daily step goal
        <input disabled={busy} key={person} name="goal" type="number" required min="1" max="999999"
          defaultValue={currentGoal(team, person)} placeholder="Enter steps per day"/>
      </label>
      <p>{!person && 'This replaces individual goals for everyone in this team. '}
        Hit rates and misses will update for past and future dates.</p>
      {error && <p role="alert">{error}</p>}
      <div>
        <button disabled={busy} type="button" className="secondary" onClick={close}>Cancel</button>
        <button disabled={busy} type="submit" className="primary">Save goal</button>
      </div>
    </form>
  </Modal>
}
