import { ArrowDownRight, ArrowUpRight, Footprints, Route, Target, TrendingUp } from 'lucide-react'
import { num, type Period, type Report } from '../utils/metrics'
import s from './Metrics.module.css'

const cards = [
  ['total', 'Total steps', Footprints, ''],
  ['km', 'Distance', Route, 'km'],
  ['avg', 'Daily average', TrendingUp, ''],
  ['rate', 'Goal hit rate', Target, '%'],
] as const

export function Metrics({ data, previous, period }: { data: Report, previous: Report, period: Period }) {
  return <div className={s.cards}>
    {cards.map(([key, title, Icon, unit]) => {
      const before = previous[key]
      const change = before ? Math.round((data[key] / before - 1) * 1000) / 10 : null
      const series = data.points.filter(p => p.count).map(p => p[key])
      const min = Math.min(...series)
      const range = Math.max(...series) - min || 1
      const points = series.map((v, i) => [2 + 96 * i / (series.length - 1 || 1), 36 - 30 * (v - min) / range])
      const line = points.map(([x,y]) => x + ',' + y).join(' ')
      return <article key={key} className={s.card}>
        <div className={s.top}><span><Icon size={19}/></span>{title}</div>
        <strong>{data.count ? num(data[key]) : '—'}{data.count > 0 && unit && <small>{unit}</small>}</strong>
        {series.length > 1 && num(data[key]).length <= 8 && <svg viewBox="0 0 100 48" aria-hidden="true" className={s.spark}>
          <defs><linearGradient id={key} x2="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".25"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/>
          </linearGradient></defs>
          <polygon points={`2,47 ${line} 98,47`} fill={`url(#${key})`}/>
          <polyline points={line} stroke="currentColor" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" fill="none"/>
        </svg>}
        <p>{data.count && change !== null ? <>
          <b className={change < 0 ? s.down : s.up}>
            {change < 0 ? <ArrowDownRight size={14}/> : change > 0 && <ArrowUpRight size={14}/>}
            {Math.abs(change)}%
          </b>vs prev. {period.toLowerCase()}
        </> : ['Logged steps','Estimated distance','Per logged person-day','Days meeting goal'][cards.findIndex(c => c[0] === key)]}</p>
      </article>
    })}
  </div>
}
