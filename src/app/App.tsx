import { CircleCheck, X } from 'lucide-react'
import { Dashboard } from '../features/dashboard'
import { StepsPage, TeamPage } from '../features/teams'
import { ImportReport } from '../features/reports'
import { Modal } from '../shared/components/Modal/Modal'
import { Header } from './components/Header'
import { CreateTeam } from './components/CreateTeam'
import { useTeams } from './hooks/useTeams'
import s from './App.module.css'

export function App() {
  const state = useTeams()
  const { team, teams, day, save, page, open, dialog, error } = state
  if (!team) return <main className={s.main} role="alert">Unable to load teams. Check browser storage permissions.</main>
  const close = () => open(null)
  const props = { team, day, onSave: save, onImport: () => open('Import CSV') }
  const alert = error && <p role="alert" className={s.error}>{error}</p>
  return (
    <>
      <Header state={state}/>
      <main className={s.main}>
        {!dialog && alert}
        {state.message && <div role="status" className={s.notice}>
          <CircleCheck size={18}/>{state.message}
          <button onClick={() => state.notify('')} aria-label="Dismiss"><X size={16}/></button>
        </div>}
        {page === 'Dashboard' && <Dashboard key={team.id + state.revision} team={team} day={day}
          onSaveGoal={updated => save(updated)} saveError={error} onDay={state.setDay} onImport={props.onImport} onLog={() => state.go('Step log')}
          onMembers={() => state.go('Members')}/>}
        {page === 'Step log' && <StepsPage onDirtyChange={state.setDirty} key={team.id} {...props}/>}
        {page === 'Members' && <TeamPage key={team.id} {...props} teamNames={teams.map(t => t.name)}/>}
        <footer className={s.footer}>
          {team.id === 'demo' && <>Sample team · </>}Saved in this browser · <button onClick={() => open('Create team')}>Create team</button>
          {document.querySelector('meta[name="walk-pack-api"]') && <> · <a href="/account">Online teams</a></>}
        </footer>
      </main>
      {dialog && <Modal close={close} title={dialog}>
        {alert}
        {dialog === 'Import CSV' ? <ImportReport team={team} onSave={save} onClose={close} onCreate={() => open('Create team')}/>
          : <CreateTeam teams={teams} create={t => state.choose(t, true)}/>}
      </Modal>}
    </>
  )
}
