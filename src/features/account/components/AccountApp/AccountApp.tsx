import { Logo } from '../../../../shared/components/Logo/Logo'
import { SessionLock } from '../SessionLock/SessionLock'
import { useState } from 'react'
import { Moon, Plus, Sun, UsersRound } from 'lucide-react'
import { useTheme } from '../../../../shared/hooks/useTheme'
import { useAccount } from '../../hooks/useAccount'
import { RosterEditor } from '../RosterEditor/RosterEditor'
import { ReviewChanges } from '../ReviewChanges/ReviewChanges'
import { Workspace, canLeave } from '../Workspace/Workspace'
import s from './AccountApp.module.css'

import type { Team } from '../../../../shared/types'

export function AccountApp({ readLocalTeams }: { readLocalTeams?: () => Team[] }) {
  const { next, toggle } = useTheme()
  const account = useAccount()
  const { team, status, edit, error, open, busy, submit, review, closeReview } = account
  const [dirty, setDirty] = useState(false)
  const ready = status === 'ready'
  return (
    <>
      <header className={s.header}>
        <div className={s.bar}>
          <strong><Logo/></strong>
          <button className={s.theme} onClick={toggle} aria-label={`Switch to ${next} mode`}>
            {next === 'dark' ? <Moon size={20}/> : <Sun size={20}/>}
          </button>
          {(ready || status === 'failed') && (
            <button className="secondary" disabled={busy} onClick={() => { if (canLeave(dirty)) void submit() }}>Sign out</button>
          )}
        </div>
      </header>
      <main className={s.main}>
        <div className={s.title}>
          <h1>Online teams</h1>
          {ready && <button className="primary" onClick={() => open('Create team')} disabled={busy || dirty}>
            <Plus size={17}/> Create team
          </button>}
        </div>
        <p className={s.description}>
          Members, goals and step logs save to your account. The <a href="/">local dashboard</a> stays separate.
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
        {ready && team && <Workspace key={team.id} team={team} account={account}
          readLocalTeams={readLocalTeams} dirty={dirty} setDirty={setDirty}/>}
        {edit && <RosterEditor edit={edit} account={account}/>}
        {!account.locked && review && <ReviewChanges {...review} close={closeReview}/>}
      </main>
      {account.locked && <SessionLock retry={account.checkSession}/>}
    </>
  )
}
