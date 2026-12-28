import { useState, useEffect } from 'react'
import type { Member } from '../../../shared/types'
import type { TeamPageProps } from '../types'
import { applyEntries, changedEntry, rebaseDrafts, validCount, type Drafts } from '../utils/entries'

export function useSteps({ team, day: initialDay, onSave, onDirtyChange }: TeamPageProps) {
  const [day, setDay] = useState(initialDay)
  const [drafts, setDrafts] = useState<Drafts>({})
  const [base, setBase] = useState(team)
  if (team !== base) {
    setBase(team)
    setDrafts(rebaseDrafts(team, drafts))
  }
  const entries = Object.values(drafts).flatMap(changed => Object.entries(changed))
  const invalidDay = entries.find(([, value]) => !validCount(value))?.[0]
  const cleared = entries.filter(([, value]) => value === '').length

  const dirty = entries.length > 0
  useEffect(() => {
    onDirtyChange?.(dirty)
    if (!dirty) return

    function warnBeforeExit(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = true
    }

    window.addEventListener('beforeunload', warnBeforeExit)
    return () => {
      window.removeEventListener('beforeunload', warnBeforeExit)
      onDirtyChange?.(false)
    }
  }, [dirty, onDirtyChange])

  function valueFor(member: Member) {
    return drafts[member.id]?.[day] ?? String(member.steps[day] ?? '')
  }

  function update(member: Member, value: string) {
    const changes = { ...drafts[member.id] }
    if (changedEntry(member.steps[day], value)) changes[day] = value
    else delete changes[day]
    setDrafts({ ...drafts, [member.id]: changes })
  }

  function save() {
    if (!day || invalidDay || !entries.length) return
    if (cleared && !window.confirm(`Remove ${cleared} saved step record(s) and save all edits?`)) return
    onSave(applyEntries(team, drafts), day)
  }

  return {
    day,
    setDay,
    valueFor,
    update,
    save,
    discard: () => setDrafts({}),
    invalidDay,
    editCount: entries.length,
    validDay: /^\d{4}-\d\d-\d\d$/.test(day),
  }
}
