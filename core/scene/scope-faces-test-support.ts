import { scopeFaces } from '../index'
import type { FinishRegionInput, ScopeFace } from '../index'
import type { FinishRegionScope, WallFaceId } from '../model/finish-regions'

export const nameOf = ({ wallId, side }: WallFaceId): string => `${wallId} ${side}`

/** How a line names a neighbor that meets a face between its own two ends, so with no end. */
export const BETWEEN_ITS_ENDS = 'between its ends'

function neighborText(neighbor: ScopeFace['atStart']): string {
  if (neighbor === undefined) return 'none'
  return `${nameOf(neighbor.face)} ${neighbor.end ?? BETWEEN_ITS_ENDS}`
}

/** The faces in the order they come in: each side, then its neighbor at its start and at its end. */
export function faceLines(input: FinishRegionInput, scope: FinishRegionScope): string[] {
  return scopeFaces(input, scope).map(
    ({ face, atStart, atEnd }) =>
      `${nameOf(face)}: ${neighborText(atStart)} | ${neighborText(atEnd)}`,
  )
}

/** The walls around the left room of the partitioned house. */
export const AROUND_LEFT_ROOM = [
  'south left: west left end | partition left start',
  'partition left: south left end | north left start',
  'north left: partition left end | west left start',
  'west left: north left end | south left start',
]
