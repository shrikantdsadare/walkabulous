import styles from './ReportsHome.module.css'

export function ReportsHome() {
  return (
    <main className={styles.home}>
      <svg aria-hidden="true" className={styles.mark} viewBox="0 0 80 80">
        <path d="M15 29c0-15 18-15 19 0l-1 10H17zm3 15h15v4a7.5 7.5 0 0 1-15 0z" />
        <path d="M46 40c1-15 19-15 19 0l-2 10H47zm1 15h15v4a7.5 7.5 0 0 1-15 0z" />
      </svg>
      <h1>Walk Pack</h1>
      <p>Team step reports</p>
    </main>
  )
}
