import { useState } from 'react'
import {
  ANGLE_TOLERANCE_RAD,
  bayFaceMeasures,
  bayForm,
  bayWithEqualSides,
  formatEntryMagnitude,
  LENGTH_TOLERANCE_MM,
  sideAngles,
  type Bay,
  type BayChanges,
  type BayFace,
  type UnitSystem,
} from '../../../core'
import { DEG_TO_RAD } from '../../plan/angles'
import { DEFAULT_ENTRY_UNIT } from '../../plan/default-entry-unit'
import type { PressOptions } from '../use-press-refusal'
import { leftSideEnd, type BaySideEnd } from './bay-facet-names'
import { sizeChanges } from './bay-size-changes'
import { useMessageOfOneChange } from './use-message-of-one-change'

const FOLLOWS_LEFT_SIDE = 'Follows the left side while both sides are kept equal'

/** The key that a bay stores the angle of a side under. */
export const ANGLE_KEY = { start: 'sideAngle', end: 'endSideAngle' } as const

const SQUARE_SIDE_DEGREES = 90

/** The angle of a side in degrees. A side with no stored angle stands square to the wall. */
export function angleOf(bay: Bay, end: BaySideEnd): number {
  return sideAngles(bay)?.[end] ?? SQUARE_SIDE_DEGREES
}

export interface BaySideLock {
  locked: boolean
  /** What a field of the right side takes while it follows the left side. */
  follower: { readOnly?: boolean; notice?: string }
  /** What the last press changed, until the bay or the face changes. Empty for nothing. */
  status: string
  toggle: () => void
}

/** The left side as it is before a press, whose length the right side takes from the press. */
interface LeftSide {
  lengthMm: number
  /** The face that the length is read at. */
  face: BayFace
  /** The effective thickness of the host wall. */
  hostThickness: number
  system: UnitSystem
}

function rightSideMessage({ lengthMm, system }: LeftSide): string {
  const unit = DEFAULT_ENTRY_UNIT[system]
  return `Right side set to ${formatEntryMagnitude(lengthMm, unit)} ${unit} to match the left side.`
}

// Solved depths, and angles solved from a typed side length, carry noise far below what a field
// shows, so both compare with a tolerance. A box bay has no side angles, so they count as equal.
function sidesDiffer(bay: Bay, { hostThickness, face }: LeftSide): boolean {
  const { start: startAngle = 0, end: endAngle = 0 } = sideAngles(bay) ?? {}
  const { start, end } = bayFaceMeasures(bay, hostThickness, face).sideDepths
  return (
    Math.abs(endAngle - startAngle) * DEG_TO_RAD > ANGLE_TOLERANCE_RAD ||
    Math.abs(end - start) > LENGTH_TOLERANCE_MM
  )
}

// The lock is editor state of the selected bay, not a stored field. A bay that stores a second angle
// or a second depth, from a typed value or an undo, shows released. Releasing it stores nothing;
// pressing it again gives both sides the angle and the depth of the left side. A change to a bow,
// which has no sides, ends a release.
export function useBaySideLock(
  bay: Bay,
  onPress: (changes: BayChanges, options?: PressOptions) => void,
  leftSide: LeftSide,
): BaySideLock {
  const [released, setReleased] = useState(false)
  if (released && bayForm(bay) === 'bow') setReleased(false)
  const storesNoSecondSide = bay.endSideAngle === undefined && bay.endDepth === undefined
  const locked = !released && storesNoSecondSide
  const { message, say } = useMessageOfOneChange([bay, leftSide.face])
  const toggle = () => {
    say('')
    if (locked) return setReleased(true)
    if (storesNoSecondSide) return setReleased(false)
    const { face, hostThickness } = leftSide
    const equal = bayWithEqualSides(bay, hostThickness, { face, side: leftSideEnd(bay) })
    const changesASide = sidesDiffer(bay, leftSide)
    const onApplied = () => {
      setReleased(false)
      if (changesASide) say(rightSideMessage(leftSide))
    }
    onPress(sizeChanges(equal), { onApplied })
  }
  const follower = locked ? { readOnly: true, notice: FOLLOWS_LEFT_SIDE } : {}
  return { locked, follower, status: message, toggle }
}
