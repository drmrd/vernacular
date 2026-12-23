import { useState } from 'react'
import {
  formatEntryMagnitude,
  sideAngles,
  type Bay,
  type BayChanges,
  type BayFace,
  type UnitSystem,
} from '../../../core'
import { DEFAULT_ENTRY_UNIT } from '../../plan/default-entry-unit'
import type { PressOptions } from '../use-press-refusal'
import { leftSideEnd, rightSideEnd, type BaySideEnd } from './bay-facet-names'

const FOLLOWS_LEFT_SIDE = 'Follows the left side while both sides are kept equal'

/** The key that a bay stores the angle of a side under. It also names the entry of the angle field. */
export const ANGLE_KEY = { start: 'sideAngle', end: 'endSideAngle' } as const

/** The angle of a side in degrees. Only a canted bay has the fields, and it stores an angle. */
export function angleOf(bay: Bay, end: BaySideEnd): number {
  return (end === 'start' ? bay.sideAngle : (bay.endSideAngle ?? bay.sideAngle)) as number
}

export interface BaySideLock {
  locked: boolean
  /** What a field of the right side takes while it follows the left side. */
  follower: { readOnly?: boolean; notice?: string }
  /** What the last press changed, until the bay or the face changes. Empty for nothing. */
  status: string
  toggle: () => void
}

// A message stands for one change of the bay, the one that the press makes. The next change, undo
// and redo included, ends it, and so does another face, because the message gives a length at one.
function useMessageOfOneChange(bay: Bay, face: BayFace) {
  const [seen, setSeen] = useState({ bay, face, changes: 0 })
  if (seen.bay !== bay || seen.face !== face) setSeen({ bay, face, changes: seen.changes + 1 })
  const [said, setSaid] = useState({ message: '', changes: 0 })
  return {
    message: said.changes === seen.changes ? said.message : '',
    say: (message: string) => setSaid({ message, changes: seen.changes + 1 }),
  }
}

/** The left side as it is before a press, whose length the right side takes from the press. */
interface LeftSide {
  lengthMm: number
  /** The face that the length is read at. */
  face: BayFace
  system: UnitSystem
}

function rightSideMessage({ lengthMm, system }: LeftSide): string {
  const unit = DEFAULT_ENTRY_UNIT[system]
  return `Right side set to ${formatEntryMagnitude(lengthMm, unit)} ${unit} to match the left side.`
}

interface LockActions {
  onPress: (changes: BayChanges, options?: PressOptions) => void
  dismissRefusal: (entry: string) => void
}

// The lock is editor state of the selected bay, not a stored field. A bay that stores two angles,
// from a typed value or an undo, shows released. Releasing it stores nothing; pressing it again
// gives both sides the angle of the left side. A change to a type with no side angles ends a release.
export function useBaySideLock(
  bay: Bay,
  { onPress, dismissRefusal }: LockActions,
  leftSide: LeftSide,
): BaySideLock {
  const [released, setReleased] = useState(false)
  if (released && sideAngles(bay) === undefined) setReleased(false)
  const locked = !released && bay.endSideAngle === undefined
  const { message, say } = useMessageOfOneChange(bay, leftSide.face)
  const toggle = () => {
    say('')
    if (locked) return setReleased(true)
    if (bay.endSideAngle === undefined) {
      setReleased(false)
      dismissRefusal(ANGLE_KEY[rightSideEnd(bay)])
      return
    }
    const sideAngle = angleOf(bay, leftSideEnd(bay))
    const changesASide = angleOf(bay, 'start') !== angleOf(bay, 'end')
    const onApplied = () => {
      setReleased(false)
      if (changesASide) say(rightSideMessage(leftSide))
    }
    onPress({ sideAngle, endSideAngle: null }, { onApplied })
  }
  const follower = locked ? { readOnly: true, notice: FOLLOWS_LEFT_SIDE } : {}
  return { locked, follower, status: message, toggle }
}
