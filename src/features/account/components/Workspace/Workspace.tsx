import { useState } from 'react'
import { Pencil, Upload, UserPlus } from 'lucide-react'
import type { useAccount } from '../../hooks/useAccount'
import { Dashboard } from '../../../dashboard'
import { StepsPage } from '../../../teams'
import { latest } from '../../../../shared/utils/dates'
import { stepPatch } from '../../utils/changes'
import type { Roster } from '../../services/roster'
import type { Team } from '../../../../shared/types'
import { OnlineImport } from '../OnlineImport/OnlineImport'
import s from './Workspace.module.css'

export function canLeave(dirty: boolean) {
  return !dirty || window.confirm('Discard unsaved step edits?')
}

type Props = {
  team: Roster
  account: ReturnType<typeof useAccount>
  readLocalTeams?: () => Team[]
  dirty: boolean
  setDirty: (dirty: boolean) => void
}

const pages = ['Dashboard', 'Step log', 'Members'] as const

export function Workspace({ team, account, dirty, setDirty, readLocalTeams }: Props) {
  const { teams, busy, open, setActive, patchTeam, error } = account
  const [importing, setImporting] = useState(false)
  const [notice, setNotice] = useState('')
  const [revision, bump] = useState(0)
  function onImport() {
    open(null)
    setNotice('')
    setImporting(true)
  }
  const [day, setDay] = useState(() => latest(team))
  const [page, setPage] = useState<typeof pages[number]>(() =>
    team.members.some(m => Object.keys(m.steps).length) ? 'Dashboard' : 'Members')

  function navigate(next: typeof page) {
    if (next === page || !canLeave(dirty)) return
    open(null)
    setPage(next)
  }

  return <>
    <section className={s.card}>
      <div className={s.tools}>
        <select aria-label="Switch team" value={team.id} disabled={busy}
          onChange={event => {
            if (canLeave(dirty)) {
              open(null)
              setActive(event.target.value)
            }
          }}>
          {teams.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
        </select>
        <nav aria-label="Online team" className={s.nav}>
          {pages.map(item => <button key={item} aria-current={item === page ? 'page' : undefined}
            disabled={busy} onClick={() => navigate(item)}>{item}</button>)}
        </nav>
      </div>
      {page === 'Members' && <>
        <div className={s.tools}>
          <button className={s.rename} disabled={busy} onClick={() => open('Rename team')}>
            <Pencil size={15}/> Rename team
          </button>
          <button className="secondary" disabled={busy} onClick={onImport}>
            <Upload size={17}/> Import CSV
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
      </>}
    </section>

    {importing && <OnlineImport team={team} account={account} readLocalTeams={readLocalTeams}
      close={() => setImporting(false)} done={(updated, result) => {
        account.replaceTeam(updated)
        setDay(result.day ?? latest(updated))
        setNotice(result.message)
        setPage('Dashboard')
        bump(n => n + 1)
        setImporting(false)
      }}/>}
    {notice && <p role="status" className={s.notice}>{notice}</p>}
    {page === 'Dashboard' && <Dashboard key={revision} onImport={onImport} team={team} day={day} onDay={setDay}
      onLog={() => navigate('Step log')} onMembers={() => navigate('Members')}
      onSaveGoal={(_, person, goal) => patchTeam({ walkerId: person || null, goal })}
      saveError={error}/>}
    {page === 'Step log' && <StepsPage onImport={onImport} team={team} day={day} busy={busy} onDirtyChange={setDirty}
      onSave={async (updated, date) => {
        if (await patchTeam(stepPatch(team, updated))) {
          if (date) setDay(date)
          setPage('Dashboard')
        }
      }}/>}
  </>
}
