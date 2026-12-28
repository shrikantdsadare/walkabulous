export interface Member {
  id: string
  name: string
  goal: number
  steps: Record<string, number>
}

export interface Team {
  id: string
  name: string
  members: Member[]
}
