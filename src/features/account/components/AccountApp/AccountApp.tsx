import { Footprints, Moon, Pencil, Plus, Sun, UserPlus, UsersRound } from 'lucide-react'
import { useTheme } from '../../../../shared/hooks/useTheme'
import { useAccount } from '../../hooks/useAccount'
import { RosterEditor } from '../RosterEditor/RosterEditor'
import s from './AccountApp.module.css'

export function AccountApp() {
  const { next, toggle } = useTheme()
  const account = useAccount()
  const { team, teams, status, edit, error, open, busy, submit, setActive } = account
  const ready = status === 'ready'
  return (
    <>
      <header className={s.header}>
        <div className={s.bar}>
          <strong><Footprints size={24}/> Walk Pack</strong>
          <button className={s.theme} onClick={toggle} aria-label={`Switch to ${next} mode`}>
            {next === 'dark' ? <Moon size={20}/> : <Sun size={20}/>}
          </button>
          {(ready || status === 'failed') && (
            <button className="secondary" disabled={busy} onClick={() => void submit()}>Sign out</button>
          )}
        </div>
      </header>
      <main className={s.main}>
        <div className={s.title}>
          <h1>Online teams</h1>
          {ready && <button className="primary" onClick={() => open('Create team')} disabled={busy}>
            <Plus size={17}/> Create team
          </button>}
        </div>
        <p className={s.description}>
          Manage team members and daily goals in your account. Step logs and CSV imports stay
          in the <a href="/">local dashboard</a> and don’t sync here.
        </p>
        {!edit && error && <p className={s.error} role="alert">{error}</p>}
        {status === 'loading' && <p role="status">Loading teams…</p>}
        {status === 'failed' && <div className={s.empty}>
          <h2>Refresh your teams</h2>
          <a className="secondary" href="/account">Reload</a>
        </div>}
        {status === 'guest' && <div className={s.empty}>
          <UsersRound size={40}/>
          <h2>Sign in to manage your teams</h2>
          <a className="primary" href="/api/v1/login">Sign in</a>
        </div>}
        {ready && !team && <div className={s.empty}>
          <UsersRound size={40}/>
          <h2>Create your first team</h2>
          <p>Once you create a team, add walkers and set their daily step goals.</p>
        </div>}
        {ready && team && <section className={s.card}>
          <div className={s.tools}>
            <select aria-label="Switch team" value={team.id} disabled={busy}
              onChange={event => setActive(event.target.value)}>
              {teams.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
            </select>
            <button className={s.rename} disabled={busy} onClick={() => open('Rename team')}>
              <Pencil size={15}/> Rename team
            </button>
            <button className="secondary" disabled={busy} onClick={() => open('Add member')}>
              <UserPlus size={17}/> Add member
            </button>
          </div>
          {!team.members.length ? <p className={s.empty}>Add your first member to {team.name}.</p> :
            <div className={s.row}><span>Member</span><span>Daily goal</span></div>}
          {team.members.map(member => <div key={member.id} className={s.row}>
            <strong>{member.name}</strong>
            <span>{member.goal.toLocaleString('en-IN')}</span>
            <button aria-label={`Edit ${member.name}`} disabled={busy} onClick={() => open(member)}>
              <Pencil size={16}/>
            </button>
          </div>)}
        </section>}
        {edit && <RosterEditor edit={edit} account={account}/>}
      </main>
    </>
  )
}
