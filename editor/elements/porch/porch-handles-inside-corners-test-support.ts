import type { Point, Porch } from '../../../core'
import { withStartingFlight } from '../../../core/porch/porch-samples-test-support'
import {
  SAMPLE_SUPPORTS,
  wrapAroundPorch,
} from '../../../core/porch/porch-inside-corner-samples-test-support'
import { inMillimeters } from '../roof/roof-tool-plan-test-support'
import { porchCorners } from './porch-tool-test-support'

const WEST_ARM_END_MM = 6000
const SOUTH_EDGE_MM = -2000
const WEST_EDGE_MM = -2000
const SHORTENED_WEST_ARM_END_MM = 5000

/** The wrap-around porch of the samples, with a flight on its south edge. */
export function wrapAroundWithFlight(): Porch {
  const porch = wrapAroundPorch({ supports: SAMPLE_SUPPORTS })
  const steps = withStartingFlight(porch)
  if (steps === undefined) throw new Error('The wrap-around porch has no room for a flight')
  return { ...porch, steps }
}

/**
 * The wrap-around porch with its west arm 1000 mm short of the north face of the house, so a drag
 * of the arm end can land on that face.
 */
export function wrapAroundWithShortWestArm(): Porch {
  const porch = wrapAroundPorch({ supports: SAMPLE_SUPPORTS })
  const outline = porch.outline.map((edge) =>
    edge.start.y === WEST_ARM_END_MM
      ? { ...edge, start: { ...edge.start, y: SHORTENED_WEST_ARM_END_MM } }
      : edge,
  )
  return { ...porch, outline }
}

/** The corners of the wrap-around porch, in whole millimeters and in no particular order. */
export function wrapAroundCorners(
  moves: { southY?: number; westX?: number } = {},
): readonly Point[] {
  const { southY = SOUTH_EDGE_MM, westX = WEST_EDGE_MM } = moves
  return [
    { x: westX, y: southY },
    { x: 10000, y: southY },
    { x: 10000, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: WEST_ARM_END_MM },
    { x: westX, y: WEST_ARM_END_MM },
  ]
}

export function sortedCornersOf(porch: Porch): readonly Point[] {
  return inMillimeters(porchCorners(porch))
}

export function sortedPoints(points: readonly Point[]): readonly Point[] {
  return inMillimeters([...points])
}
