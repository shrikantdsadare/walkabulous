import { ranks } from '../utils/ranks'
import { Crown, Flag } from 'lucide-react'
import { num, type Report } from '../utils/metrics'
import s from './MemberChart.module.css'

interface Props {
  rows: Report['rows']
  person: string
  onSelect: (id: string) => void
}

export function MemberChart({ rows, person, onSelect }: Props) {
  const max = rows.reduce((largest, row) => Math.max(largest, row.total), 1)
  const places = ranks(rows)
  return (
    <div className={s.chart}>
      <div className={s.caption}><Flag size={14}/>Team race · Select a walker to focus</div>
      <div className={s.lanes} role="group" aria-label="Steps by member">
        {rows.map(({ member, total, count }, index) => {
          const selected = person === member.id
          const result = count ? num(total) + ' steps' : 'No entry'
          return <button key={member.id} className={s.lane} aria-pressed={selected}
            aria-label={member.name + ', ' + result} title={member.name + ' · ' + result}
            onClick={() => onSelect(selected ? '' : member.id)}>
            <span className={s.person}>
              <span>{member.name}</span>
              {places[index] === 1 && <Crown size={17} aria-label="Leader"/>}
            </span>
            <svg width="100%" height="16" aria-hidden="true">
              <rect width="100%" height="16" rx="8" className={s.track}/>
              <rect width={100 * total / max + '%'} height="16" rx="8" className={s.bar}/>
            </svg>
            <strong>{count ? num(total) : '—'}</strong>
          </button>
        })}
      </div>
    </div>
  )
}
