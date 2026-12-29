import { expect } from 'vitest'
import { scopeFaces } from '../index'
import type { FinishRegionInput, ScopeFace } from '../index'
import type { FinishRegionScope, WallFaceId } from '../model/finish-regions'

export const nameOf = ({ wallId, side }: WallFaceId): string => `${wallId} ${side}`

function neighborText(neighbor: ScopeFace['atStart']): string {
  return neighbor === undefined ? 'none' : `${nameOf(neighbor.face)} ${neighbor.end}`
}

/** The faces in the order they come in: each side, then its neighbor at its start and at its end. */
export function faceLines(input: FinishRegionInput, scope: FinishRegionScope): string[] {
  return scopeFaces(input, scope).map(
    ({ face, atStart, atEnd }) =>
      `${nameOf(face)}: ${neighborText(atStart)} | ${neighborText(atEnd)}`,
  )
}

/** A neighbor that meets a face between its own two ends, so either end may be named. */
export const midway = (face: string): string => `${face} (start|end)`

export const lineOf = (pattern: string): unknown =>
  expect.stringMatching(new RegExp(`^${pattern.replace(' | ', ' \\| ')}$`))

/** The walls around the left room of the partitioned house. */
export const AROUND_LEFT_ROOM = [
  'south left: west left end | partition left start',
  'partition left: south left end | north left start',
  'north left: partition left end | west left start',
  'west left: north left end | south left start',
]
