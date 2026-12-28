import { useState } from 'react'
import { Pencil, Upload, UserPlus, UsersRound } from 'lucide-react'
import type { TeamPageProps } from '../../types'
import type { Edit } from '../../utils/roster'
import { TeamEditor } from '../TeamEditor/TeamEditor'
import css from './TeamPage.module.css'

export function TeamPage({ team, teamNames, onSave, onImport }: TeamPageProps) {
  const [edit, setEdit] = useState<Edit | null>(null)

  return (
    <section className={css.page}>
      <header className={css.heading}>
        <h1>Members</h1>
        <div className={css.actions}>
          <button className="secondary" onClick={onImport}><Upload size={17} /> Import CSV</button>
          <button className="primary" onClick={() => setEdit('add')}>
            <UserPlus size={17} /> Add member
          </button>
        </div>
      </header>
      <div className={css.roster}>
        <header className={css.team}>
          <UsersRound size={21} />
          <h2>{team.name}</h2>
          <button className={css.edit} onClick={() => setEdit('rename')} aria-label="Rename team">
            <Pencil size={16} />
          </button>
          <span>{team.members.length} {team.members.length === 1 ? 'member' : 'members'}</span>
        </header>
        {team.members.length ? (
          <>
            <div className={css.columns}>
              <span>Member</span><span>Daily goal</span><span>Days logged</span>
            </div>
            {team.members.map(member => (
              <div key={member.id} className={css.row}>
                <div className={css.person}>
                  <div className={css.avatar} aria-hidden="true">
                    {member.name.split(' ').slice(0, 2).map(word => word[0]).join('').toUpperCase()}
                  </div>
                  <span>{member.name}</span>
                </div>
                <span>{member.goal.toLocaleString('en-IN')}</span>
                <span>{Object.keys(member.steps).length}</span>
                <button className={css.edit} onClick={() => setEdit(member)} aria-label={`Edit ${member.name}`}>
                  <Pencil size={16} />
                </button>
              </div>
            ))}
          </>
        ) : (
          <div className={css.empty}>
            <UsersRound size={35} />
            <h3>Start building your team</h3>
            <p>Add members individually or import a CSV to add everyone at once.</p>
          </div>
        )}
      </div>
      {edit && (
        <TeamEditor team={team} teamNames={teamNames} edit={edit} onSave={onSave}
          onClose={() => setEdit(null)} />
      )}
    </section>
  )
}
