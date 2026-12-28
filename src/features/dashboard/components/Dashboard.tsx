import { ExportPdf } from './ExportPdf/ExportPdf'
import { useState } from 'react'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Plus, Target, Upload, UsersRound } from 'lucide-react'
import type { Team } from '../../../shared/types'
import { dashboardReports, bounds, type Period } from '../utils/metrics'
import { GoalEditor } from './GoalEditor'
import { Metrics } from './Metrics'
import { Journey } from './Journey'
import { Activity } from './Activity'
import { Leaderboard } from './Leaderboard'
import s from './Dashboard.module.css'

interface Props {
  team: Team
  day: string
  onSaveGoal: (team: Team, person: string, goal: number) => boolean | Promise<boolean>
  saveError: string
  onDay: (day: string) => void
  onLog: () => void
  onMembers: () => void
  onImport?: () => void
}

export function Dashboard({ team, day, onSaveGoal, saveError, onDay, onLog, onMembers, onImport }: Props) {
  const [editing, setEditing] = useState(false)
  const [period, setPeriod] = useState<Period>('Week')
  const [person, filter] = useState('')
  const { data, previous, board } = dashboardReports(team.members, day, period, person)

  return <div className={s.page}>
    <div className={s.heading}>
      <h1>Team overview{team.id === 'demo' && <span className={s.sample}>Sample</span>}</h1>
      <div>
        {team.members.length > 0 && <ExportPdf key={team.id} team={team} day={day} period={period} filtered={!!person}/>}
        {team.members.length > 0 && <button className="secondary" onClick={() => setEditing(true)}>
          <Target size={17}/>Set daily goal
        </button>}
        <button className="secondary" onClick={onLog}><Plus size={18}/>Log steps</button>
        {onImport && <button className="primary" onClick={onImport}><Upload size={17}/>Import CSV</button>}
      </div>
    </div>
    {!team.members.length ? <section className={s.blank}>
      <UsersRound size={36}/><h2>Welcome to {team.name}</h2>
      <p>{onImport ? 'Import a group CSV to create your roster and see your first report, or add members yourself.' : 'Add members to start logging steps.'}</p>
      <button className="secondary" onClick={onMembers}><Plus size={16}/>Add members</button>
    </section> : <>
      <div className={s.filters}>
        <div className={s.tabs}>
          {(['Day','Week','Month','Year'] as const).map(p =>
            <button key={p} aria-pressed={period === p} onClick={() => setPeriod(p)}>{p}</button>)}
        </div>
        <div className={s.range}>
          <button aria-label="Previous period" disabled={data.start <= '0001-01-01'}
            onClick={() => onDay(previous.start)}><ChevronLeft size={17}/></button>
          <label><CalendarDays size={16}/>{data.title}
            <input type="date" value={day} aria-label="Jump to date" min="0001-01-01" max="9999-12-31"
              onChange={e => { if (e.target.value && e.target.validity.valid) onDay(e.target.value) }}/>
          </label>
          <button aria-label="Next period" disabled={data.end >= '9999-12-31'}
            onClick={() => onDay(bounds(day, period, 1).start)}><ChevronRight size={17}/></button>
        </div>
        <label className={s.member}>
          <UsersRound size={17}/>
          <select aria-label="Filter by member" value={person} onChange={e => filter(e.target.value)}>
            <option value="">All members</option>
            {team.members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <ChevronDown size={16}/>
        </label>
      </div>
      {editing && <GoalEditor team={team} initialPerson={person} onSave={onSaveGoal}
        error={saveError} close={() => setEditing(false)}/>}
      <Metrics data={data} previous={previous} period={period}/>
      <div className={s.split}>
        <Activity data={data} board={board} dayView={period === 'Day'} person={person} onSelect={filter}/>
        <Journey km={data.km} period={period}/>
      </div>
      <Leaderboard data={board} onSelect={id => { filter(id); window.scrollTo(0, 0) }} onMembers={onMembers}/>
      <p className={s.note}>Misses count logged days below the daily goal. Unreported days are excluded from averages and goals. The whole team ranks by fewest misses, then highest total steps.
        Distance assumes 0.75 m per step. India journeys compare straight-line distances.</p>
    </>}
  </div>
}
