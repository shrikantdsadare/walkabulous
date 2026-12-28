import type { ImportPreview, ImportRow } from '../../../../shared/imports'
import { normalizeName } from '../../../../shared/utils/names'
import { describe, rowTotal } from '../../utils/imports'
import s from './ImportDetails.module.css'

export function ImportDetails({ rows, preview }: { rows: ImportRow[], preview?: ImportPreview }) {
  const summary = preview?.summary
  const matches = new Map(preview?.matches.map(item => [normalizeName(item.name), item]))
  const { total, range } = describe(rows)
  return <>
    <p><strong>{rows.length} members · {total.toLocaleString('en-IN')} steps</strong><br/>{range}</p>
    {summary && <p className={s.summary}>
      {summary.added} new members · {summary.matched} matched by name<br/>
      {summary.inserted} new entries · {summary.replaced} replacements · {summary.unchanged} unchanged
    </p>}
    <div className={s.rows} tabIndex={0}>
      {rows.map(row => {
        const match = matches.get(normalizeName(row.name))
        return <article key={row.name}>
          <strong>{row.name}</strong> {match && (match.walkerId ? '· Matched' : '· New')}
          <p>{rowTotal(row).toLocaleString('en-IN')} steps · Daily goal {row.goal}
            {match && match.goal !== row.goal && <b> → keeping online goal {match.goal}</b>}
          </p>
          {match && match.changes.length > 0 && <details>
            <summary>{match.changes.length} replacements</summary>
            {match.changes.map(change =>
              <p key={change.date}>{change.date} · {change.before} → {change.after}</p>)}
          </details>}
        </article>
      })}
    </div>
  </>
}
