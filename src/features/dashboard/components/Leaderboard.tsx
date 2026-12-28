import { useState } from 'react'
import { MissedDays } from './MissedDays'
import { ArrowRight, ChevronRight, Trophy } from 'lucide-react'
import { num, type Report } from '../utils/metrics'
import s from './Leaderboard.module.css'

interface Props {
  data: Report
  onSelect: (id: string) => void
  onMembers: () => void
}

function initials(name: string) {
  return name.split(' ').slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase()
}

function ranks(rows: Report['rows']) {
  const byTotal = new Map<number, number>()
  return rows.map(({ count, total }, index) => {
    if (!count) return '—'
    if (!byTotal.has(total)) byTotal.set(total, index + 1)
    return byTotal.get(total)
  })
}

export function Leaderboard({ data, onSelect, onMembers }: Props) {
  const [selected, select] = useState('')
  const walker = data.rows.find(row => row.member.id === selected)
  const places = ranks(data.rows)
  return (
    <section className={s.card} aria-label="Team standings">
      <header className={s.header}>
        <h2><Trophy aria-hidden="true" size={21} /> Leaderboard</h2>
        <button type="button" onClick={onMembers}>View members <ArrowRight size={16} /></button>
      </header>
      {data.rows.length === 0 ? (
        <p className={s.empty}>Add a member or import a report to see the team standings.</p>
      ) : (
        <table className={s.board} aria-label="Members ranked by total steps">
          <thead>
            <tr>
              <th scope="col" className={s.rank}>Rank</th>
              <th scope="col" className={s.member}>Member</th>
              <th scope="col" className={s.misses}>Misses</th>
              <th scope="col" className={s.total}>Total steps</th>
              <th scope="col" className={s.average}>Daily avg</th>
              <th scope="col" className={s.distance}>Distance</th>
              <th scope="col" className={s.hit}>Goal hit rate</th>
              <th aria-label="View details" className={s.arrow} />
            </tr>
          </thead>
          <tbody>
            {data.rows.map(({ member, count, total, km, avg, rate, hits, misses }, index) => (
              <tr key={member.id}>
                <td className={s.rank}><span data-place={places[index]}>{places[index]}</span></td>
                <th scope="row" className={s.member}>
                  <button type="button" onClick={() => onSelect(member.id)} aria-label={`View ${member.name}`}>
                    <span className={s.avatar} aria-hidden="true">{initials(member.name)}</span>
                    <span className={s.name}>{member.name}<small>Goal {num(member.goal)}</small></span>
                  </button>
                </th>
                <td className={s.misses}>
                  {count ? <button type="button" data-perfect={misses === 0}
                    onClick={() => select(member.id)} aria-haspopup="dialog"
                    aria-label={`${member.name}: ${misses} missed ${misses === 1 ? 'day' : 'days'}`}
                    title="Show daily goal details">{misses}</button> : '—'}
                </td>
                <td className={s.total}>{count ? num(total) : '—'}</td>
                <td className={s.average}>{count ? num(avg) : '—'}</td>
                <td className={s.distance}>{count ? `${num(km)} km` : '—'}</td>
                <td className={s.hit}>
                  {count ? (
                    <div className={s.rate} title={`${hits} of ${count} logged days met goal`}>
                      <progress max={100} value={rate} aria-label={`${member.name} goal hit rate`} />
                      {rate}%
                    </div>
                  ) : '—'}
                </td>
                <td className={s.arrow}><ChevronRight size={17} aria-hidden="true" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {walker && <MissedDays walker={walker} period={data.title} close={() => select('')}/>}
    </section>
  )
}
