import type { Team } from '../../shared/types'

export type TeamPageProps = {
  team: Team
  day: string
  onSave: (team: Team, day?: string) => void
  busy?: boolean
  onImport?: () => void
  teamNames?: string[]
  onDirtyChange?: (dirty: boolean) => void
}
