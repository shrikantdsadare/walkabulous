import { CircleCheck, Target } from 'lucide-react'
import { Modal } from '../../../shared/components/Modal/Modal'
import { num, type Report } from '../utils/metrics'
import s from './MissedDays.module.css'

const calendar = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
})

interface Props {
  walker: Report['rows'][number]
  period: string
  close: () => void
}

export function MissedDays({ walker, period, close }: Props) {
  const { member, missedDays, count } = walker
  const days = [...missedDays].sort((a, b) => b.date.localeCompare(a.date))
  const total = days.reduce((sum, day) => sum + day.shortfall, 0)

  return <Modal title={`Goal details for ${member.name}`} close={close}>
    <div className={s.panel}>
      <h2>{member.name}</h2>
      <p>{period}</p>
      <div className={s.goal}><Target size={18}/>Daily goal · {num(member.goal)} steps</div>
      {days.length > 0 ? <>
        <h3>{days.length} of {count} logged {count === 1 ? 'day' : 'days'} below goal</h3>
        <div className={s.scroll} tabIndex={0} role="region" aria-label="Missed days">
          <table aria-label="Daily shortfalls">
            <thead><tr><th scope="col">Date</th><th scope="col">Steps walked</th><th scope="col">Steps short</th></tr></thead>
            <tbody>
              {days.map(({ date, steps, shortfall }) => <tr key={date}>
                <th scope="row"><time dateTime={date}>{calendar.format(new Date(date))}</time></th>
                <td>{num(steps)}</td>
                <td>{num(shortfall)}</td>
              </tr>)}
            </tbody>
          </table>
        </div>
        <div className={s.total}>Total shortfall <strong>{num(total)} {total === 1 ? 'step' : 'steps'}</strong></div>
      </> : <div className={s.perfect}>
        <CircleCheck size={30}/>
        <h3>Goal met on every logged day!</h3>
        <p>{count} {count === 1 ? 'day' : 'days'} logged · 0 misses</p>
      </div>}
    </div>
  </Modal>
}
