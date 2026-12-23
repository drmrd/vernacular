import { useState } from 'react'
import { sideAngles, type Bay, type BayChanges } from '../../../core'
import { leftSideEnd, type BaySideEnd } from './bay-facet-names'

const FOLLOWS_LEFT_SIDE = 'Follows the left side while both sides are kept equal'

/** The angle of a side in degrees. Only a canted bay has the fields, and it stores an angle. */
export function angleOf(bay: Bay, end: BaySideEnd): number {
  return (end === 'start' ? bay.sideAngle : (bay.endSideAngle ?? bay.sideAngle)) as number
}

export interface BaySideLock {
  locked: boolean
  /** What a field of the right side takes while it follows the left side. */
  follower: { readOnly?: boolean; notice?: string }
  toggle: () => void
}

// The lock is editor state of the selected bay, not a stored field. A bay that stores two angles,
// from a typed value or an undo, shows released. Releasing it stores nothing; pressing it again
// gives both sides the angle of the left side. A change to a type with no side angles ends a release.
export function useBaySideLock(
  bay: Bay,
  onPress: (changes: BayChanges, onApplied?: () => void) => void,
): BaySideLock {
  const [released, setReleased] = useState(false)
  if (released && sideAngles(bay) === undefined) setReleased(false)
  const locked = !released && bay.endSideAngle === undefined
  const toggle = () => {
    if (locked) return setReleased(true)
    const sideAngle = angleOf(bay, leftSideEnd(bay))
    onPress({ sideAngle, endSideAngle: null }, () => setReleased(false))
  }
  const follower = locked ? { readOnly: true, notice: FOLLOWS_LEFT_SIDE } : {}
  return { locked, follower, toggle }
}
