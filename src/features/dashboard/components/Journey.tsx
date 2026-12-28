import { postcard } from '../utils/postcards'
import { ArrowRight, MapPinned } from 'lucide-react'
import { journey } from '../utils/journey'
import { num, type Period } from '../utils/metrics'
import s from './Journey.module.css'

export function Journey({ km, period }: { km: number, period: Period }) {
  const { from, to, distance, comparison } = journey(km)
  const scene = km > 0 ? postcard(to) : null
  return <section className={s.journey} title="Estimated using 0.75 metres per step and approximate straight-line distances.">
    <div className={s.tag}><MapPinned size={16}/>India journey</div>
    {km ? <>
      <h2>{from} <ArrowRight size={24}/> {to}</h2>
      <p>You walked <strong>{km < 0.05 ? '<0.1' : num(km)} km</strong> {period === 'Day' ? 'in one day' : 'this ' + period.toLowerCase()}, {comparison} the {num(distance)} km between these places.</p>
    </> : <><h2>Where will you go?</h2><p>Log steps to discover a distance across India.</p></>}
    {scene && <figure className={s.postcard}>
      <img src={scene.src} alt=""/>
      <figcaption>{scene.caption}</figcaption>
    </figure>}
  </section>
}
