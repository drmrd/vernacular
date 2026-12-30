import { expect } from 'vitest'
import type { Bay } from '../model/bay'
import { bayFaceMeasures, type BayFace } from './bay-face-measures'
import type { TypedBayMeasure } from './bay-from-face-measure'
import { HOUSE_WALL_THICKNESS_MM } from './bay-house-test-support'

const DIGITS = 2

export type StoredSize = Partial<
  Pick<Bay, 'width' | 'depth' | 'endDepth' | 'sideAngle' | 'endSideAngle'>
>

/** Passes when the record stores each of these numbers to two places. */
export function expectStored(bay: Bay, stored: StoredSize): void {
  for (const [key, value] of Object.entries(stored)) {
    expect(bay[key as keyof StoredSize], key).toBeCloseTo(value, DIGITS)
  }
}

/**
 * What the face shows under the name of a measure. An angle is the stored one, the same at both
 * faces. A measure of both sides or both angles reads the one at the start side.
 */
export function readingOf(bay: Bay, face: BayFace, measure: TypedBayMeasure['measure']): number {
  const shown = bayFaceMeasures(bay, HOUSE_WALL_THICKNESS_MM, face)
  const [startSide, front, endSide] = shown.facetLengths as [number, number, number]
  const readings: Record<TypedBayMeasure['measure'], number | undefined> = {
    depth: shown.depth,
    width: shown.width,
    front,
    startSide,
    endSide,
    sides: startSide,
    startDepth: shown.sideDepths.start,
    endDepth: shown.sideDepths.end,
    startAngle: bay.sideAngle,
    endAngle: bay.endSideAngle ?? bay.sideAngle,
    angles: bay.sideAngle,
  }
  return readings[measure] as number
}
