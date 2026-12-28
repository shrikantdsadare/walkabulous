import { appName } from '../../brand'
import mark from './walkabulous.png'
import s from './Logo.module.css'

export function Logo() {
  return <><img className={s.mark} src={mark} alt=""/>{appName}</>
}
