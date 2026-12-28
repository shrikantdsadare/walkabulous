import { FileSpreadsheet, UploadCloud } from 'lucide-react'
import type { Team } from '../../../../shared/types'
import { useImport } from '../../hooks/useImport'
import styles from './ImportReport.module.css'

interface Props {
  team: Team
  onSave: (team: Team, day: string) => void
  onCreate: () => void
  onClose: () => void
}

export function ImportReport({ team, onSave, onClose, onCreate }: Props) {
  const { preview, error, pending, load } = useImport(team)

  return (
    <div className={styles.panel}>
      <h2>Import CSV</h2>
      <p>Import daily steps into <strong>{team.name}</strong>. Members are matched by full name.</p>
      {team.id === 'demo' && !preview && <p>
        This team contains sample data. <button className={styles.create} onClick={onCreate}>Create your own team</button>
      </p>}
      <label
        className={preview ? styles.replace : styles.upload}
        onDragOver={event => event.preventDefault()}
        onDrop={event => {
          event.preventDefault()
          const file = event.dataTransfer.files[0]
          if (file) void load(file)
        }}
      >
        {preview ? <FileSpreadsheet size={20} /> : <UploadCloud size={30} />}
        <strong>{preview ? 'Choose another CSV' : 'Choose a CSV or drop it here'}</strong>
        {!preview && <span>Up to 1 MB · Stored in this browser</span>}
        <input
          type="file"
          aria-label="Choose CSV file"
          accept=".csv,text/csv"
          onChange={event => {
            const file = event.target.files?.[0]
            if (file) void load(file)
            event.target.value = ''
          }}
        />
      </label>
      {pending && <p role="status">Reading report…</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {preview ? (
        <>
          <div className={styles.summary}>
            <strong>{preview.matches.length} {preview.matches.length === 1 ? 'member' : 'members'}</strong>
            <span>{preview.start}{preview.start !== preview.day && ` – ${preview.day}`}</span>
          </div>
          <ul className={styles.people} aria-label="Import preview">
            {preview.matches.map(person => (
              <li key={person.name}>
                <strong>{person.name}</strong>
                <span>{person.isNew ? 'New' : 'Matched'}</span>
                <span>{person.total.toLocaleString('en-IN')} steps</span>
              </li>
            ))}
          </ul>
          <p>Blank cells leave existing steps untouched. Existing goals are kept.</p>
          {preview.skipped > 0 && <p>Rows skipped with no daily values: {preview.skipped}</p>}
          {preview.changed > 0 && (
            <p role="alert" className={styles.warning}>
              This will replace {preview.changed} existing daily {preview.changed === 1 ? 'count' : 'counts'},
              including any manual edits on those days.
            </p>
          )}
        </>
      ) : (
        <p>Include First Name, optional Last Name and Daily Step Goal, and a column for each
          day in YYYY-MM-DD format. Only daily counts contribute to totals.</p>
      )}
      <div className={styles.actions}>
        <button type="button" className="secondary" onClick={onClose}>Cancel</button>
        <button
          type="button"
          className="primary"
          disabled={!preview}
          onClick={() => preview && onSave(preview.team, preview.day)}
        >
          {preview?.changed ? 'Replace & import' : 'Import steps'}
        </button>
      </div>
    </div>
  )
}
