import { useState } from 'react'
import { num, type Report } from '../utils/metrics'
import { MemberChart } from './MemberChart'
import s from './Activity.module.css'

interface Props {
  data: Report
  board: Report
  dayView: boolean
  person: string
  onSelect: (id: string) => void
}

export function Activity({ data, board, dayView, person, onSelect }: Props) {
  const [compare, setCompare] = useState(false)
  const byMember = dayView || compare
  const [focus, set] = useState<number | null>(null)
  const logged = data.points.filter(p => p.count)
  const highest = Math.max(1, ...logged.map(p => p.total))
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(highest)) - 1)
  const step = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12.5, 15, 20, 25]
    .map(n => Math.ceil(n * unit)).find(n => n * 4 >= highest) ?? highest
  const max = step * 4
  const avg = data.total / (logged.length || 1)
  const monthly = data.points.length > 12

  return <section className={s.panel}>
    <div className={s.head}>
      <h2>{byMember ? 'Steps by member' : 'Step activity'}</h2>
      {!dayView && <div className={s.tabs}>
        <button aria-pressed={!compare} onClick={() => setCompare(false)}>Trend</button>
        <button aria-pressed={compare} onClick={() => setCompare(true)}>By member</button>
      </div>}
    </div>
    {byMember ? <MemberChart rows={board.rows} person={person} onSelect={onSelect}/> : <>

      <div className={s.key}><span>Steps</span><span title={num(avg)}>Average · {num(Math.round(avg))}</span></div>
    {!logged.length ? <p className={s.empty}>No steps logged for this period.</p> :
      <div className={s.grid}>
        <div className={s.axis}>
          {[4,3,2,1,0].map(i => <span key={i}>{i * step >= 1000 ? num(i * step / 1000) + 'k' : num(i * step)}</span>)}
        </div>
        <div className={s.plot}>
          <div className={s.lines}>{[0,1,2,3,4].map(i => <div key={i}/>)}</div>
          {data.points.map((p, i) => {
            const description = p.count ? num(p.total) + ' steps' : 'No entry'
            const pct = p.total / max * 100
            return <button type="button" key={p.detail} className={s.column}
              onMouseEnter={() => set(i)} onMouseLeave={() => set(null)}
              onClick={() => set(i)} onFocus={() => set(i)} onBlur={() => set(null)}
              onKeyDown={e => { if (e.key === 'Escape') set(null) }}
              aria-label={p.detail + ', ' + description}>
              <svg width="100%" height="100%" aria-hidden="true">
                <defs><linearGradient id={'bar' + i} x2="0" y2="1">
                  <stop stopColor="#7358fa"/><stop offset="1" stopColor="#a597ff"/>
                </linearGradient></defs>
                <rect width="100%" y={100 - pct + '%'} height={pct + '%'} rx="6" fill={'url(#bar' + i + ')'}/>
              </svg>
              <span className={s.tick}>{!monthly || i % 5 === 0 ? p.name : ''}</span>
              {focus === i && <span className={s.tip}>{p.detail} · {description}</span>}
            </button>
          })}
          <svg className={s.mean} width="100%" height="100%" aria-label={'Average ' + num(avg)}>
            <line x1="0" x2="100%" y1={100 - avg / max * 100 + '%'} y2={100 - avg / max * 100 + '%'}
              stroke="#ff9043" strokeWidth="2" strokeDasharray="6 5"/>
          </svg>
        </div>
      </div>}
    </>}
  </section>
}
