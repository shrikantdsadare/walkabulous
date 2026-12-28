import { sampleUrl } from '../../assets/sample'
import { Modal } from '../../../../shared/components/Modal/Modal'
import { useOnlineImport, type ImportProps } from '../../hooks/useOnlineImport'
import { ImportDetails } from '../ImportDetails/ImportDetails'
import s from './OnlineImport.module.css'

export function OnlineImport(props: ImportProps) {
  const flow = useOnlineImport(props)
  const { team, close, readLocalTeams } = props
  const { input, preview, label, error, busy, checked, local, uncertain, stale } = flow
  const action = stale ? 'Refresh team' : uncertain ? 'Retry import' : preview ? 'Confirm import' : 'Preview online'
  function cancel() {
    if (!busy && (!uncertain || window.confirm('The import may have completed. Close without checking its receipt?'))) close()
  }
  return <Modal title="Import to team" close={cancel}>
    <section className={s.body}>
      <h2>Import to {team.name}</h2>
      {!input && !local && <>
        <label className={s.file}>Choose a CSV report
          <input type="file" accept=".csv,text/csv" disabled={busy} onChange={event => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) void flow.chooseFile(file)
          }}/>
        </label>
        <a download="WalkAbulous-sample.csv" href={sampleUrl}>Download sample CSV</a>
        {readLocalTeams && <button className="secondary" disabled={busy} onClick={flow.listLocal}>
          Copy a local team
        </button>}
      </>}
      {local && !input && <>
        <p>Choose a team from this browser. Sample walkers stay local, even if edited.
          For a team split into parts, copy each part separately.</p>
        <select aria-label="Local team" defaultValue="" onChange={event => flow.chooseLocal(event.target.value)}>
          <option disabled value="">Select a local team</option>
          {local.map(t => <option value={t.id} key={t.id}>{t.name} · {t.members.length} members</option>)}
        </select>
      </>}
      {input && <>
        <strong>{label}</strong>
        <ImportDetails rows={input.rows} preview={preview}/>
        {!preview && <p>Preview sends these names, goals and daily counts to your online account.
          Your team changes only after confirmation. The original stays on this device.</p>}
        {preview && preview.summary.added > 0 && <label className={s.check}>
          <input type="checkbox" disabled={busy || uncertain} checked={checked}
            onChange={event => flow.setChecked(event.target.checked)}/>
          I checked new names for renamed or duplicate members.
        </label>}
      </>}
      {error && <p role="alert">{error}</p>}
      <div className={s.actions}>
        <button disabled={busy} onClick={cancel}>Cancel</button>
        {(input || local) && !uncertain &&
          <button disabled={busy} className="secondary" onClick={flow.reset}>Start over</button>}
        {input && <button className="primary" disabled={busy || (!!preview?.summary.added && !checked)}
          onClick={() => void flow.submit()}>{busy ? 'Working…' : action}</button>}
      </div>
    </section>
  </Modal>
}
