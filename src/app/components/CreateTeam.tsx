import { useState } from 'react'
import { normalizeName } from '../../shared/utils/names'
import type { Team } from '../../shared/types'
import s from './CreateTeam.module.css'

export function CreateTeam({ teams, create }: { teams: Team[], create: (t: Team) => void }) {
  const [name, set] = useState('')
  const duplicate = teams.some(t => normalizeName(t.name) === normalizeName(name))
  return (
    <form className={s.form} onSubmit={e => {
      e.preventDefault()
      if (name.trim() && !duplicate) create({ id: crypto.randomUUID(), name: name.trim(), members: [] })
    }}>
      <h2>Create team</h2>
      <p>Add members manually or import your group step report. Data stays in this browser.</p>
      <label>Team name
        <input required maxLength={40} value={name} onChange={e => set(e.target.value)} placeholder="e.g. Morning Movers"/>
      </label>
      {duplicate && <p role="alert">This team name is taken.</p>}
      <button className="primary" disabled={duplicate || !name.trim()}>Create team</button>
    </form>
  )
}
