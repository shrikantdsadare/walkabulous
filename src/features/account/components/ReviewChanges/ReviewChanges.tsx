import { Modal } from '../../../../shared/components/Modal/Modal'
import { comparison, type Patch } from '../../utils/changes'
import type { Roster } from '../../services/roster'
import s from './ReviewChanges.module.css'

type Props = { latest: Roster, patch: Patch, close: () => void }

export function ReviewChanges({ latest, patch, close }: Props) {
  const rows = comparison(latest, patch)
  return <Modal title="Review changes" close={close}>
    <section className={s.review}>
      <h2>Review changes</h2>
      <p>{latest.name} changed since you opened it. Compare the latest values with your draft.
        Return to your draft to edit or save it again.</p>
      <div>
        <table>
          <thead><tr><th>Member</th><th>Latest</th><th>Draft</th></tr></thead>
          <tbody>{rows.map((row, i) =>
            <tr key={i}><td>{row.label}</td><td>{row.latest}</td><td>{row.draft}</td></tr>)}</tbody>
        </table>
      </div>
      <button className="primary" onClick={close}>Return to draft</button>
    </section>
  </Modal>
}
