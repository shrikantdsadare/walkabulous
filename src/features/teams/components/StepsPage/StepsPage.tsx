import { ChevronLeft, ChevronRight, Save, Upload } from 'lucide-react'
import type { TeamPageProps } from '../../types'
import { useSteps } from '../../hooks/useSteps'
import { moveDay, validCount } from '../../utils/entries'
import css from './StepsPage.module.css'

export function StepsPage(props: TeamPageProps) {
  const { team, onImport, busy } = props
  const { day, setDay, validDay, valueFor, update, save, discard, invalidDay, editCount } = useSteps(props)
  return (
    <section className={css.page}>
      <header className={css.heading}>
        <div>
          <h1>Step log</h1>
          <p>Add or correct daily counts for {team.name}.</p>
        </div>
        {onImport && <button className="secondary" onClick={onImport} disabled={!!editCount}>
          <Upload size={17} /> Import CSV
        </button>}
      </header>
      {!team.members.length ? (
        <div className={css.empty}>Add a member in Members{onImport && ' or import a CSV'} to start logging steps.</div>
      ) : (
        <form inert={busy} className={css.card} onSubmit={event => { event.preventDefault(); save() }}>
          <header className={css.controls}>
            <h2>Daily entries</h2>
            <div className={css.date}>
              <button type="button" aria-label="Previous day" disabled={!validDay || day === '0001-01-01'}
                onClick={() => setDay(moveDay(day, -1))}>
                <ChevronLeft size={18} />
              </button>
              <input type="date" aria-label="Entry date" value={day} required min="0001-01-01"
                max="9999-12-31" onChange={event => setDay(event.target.value)} />
              <button type="button" aria-label="Next day" disabled={!validDay || day === '9999-12-31'}
                onClick={() => setDay(moveDay(day, 1))}>
                <ChevronRight size={18} />
              </button>
            </div>
          </header>
          <p className={css.hint}>Enter 0 for a day with no steps. Clear an entry to remove the record.</p>
          <div className={css.columns}><span>Member</span><span>Steps</span></div>
          {team.members.map(member => (
            <label className={css.row} key={member.id}>
              <span>{member.name}</span>
              <input inputMode="numeric" placeholder="—" disabled={!validDay}
                value={valueFor(member)} onChange={event => update(member, event.target.value.trim())}
                aria-invalid={!validCount(valueFor(member))} />
            </label>
          ))}
          {invalidDay && (
            <p role="alert" className={css.error}>
              Use whole numbers from 0 to 999,999 for {invalidDay}.
              {invalidDay !== day && (
                <button type="button" onClick={() => setDay(invalidDay)}>Go to entry</button>
              )}
            </p>
          )}
          <div className={css.actions}>
            <span role="status">{editCount ? `${editCount} unsaved ${editCount === 1 ? 'edit' : 'edits'}` : ''}</span>
            {editCount > 0 && <button type="button" className="secondary" onClick={discard}>Reset</button>}
            <button type="submit" className="primary" disabled={!editCount || !!invalidDay || !validDay}>
              <Save size={17} /> Save steps
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
