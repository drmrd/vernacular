import { DERIVED_COORDINATE_GRID_MM } from '../geometry/tolerance'
import type { Bay } from '../model/bay'
import { bayFaceMeasures, type BayFace } from './bay-face-measures'
import { type BaySidePair, centerlineDepths } from './bay-facets'

/** The depth that each side of a bay should read along one face of its walls. */
export interface SideDepthsAtFace {
  readonly face: BayFace
  readonly sideDepths: BaySidePair
}

/**
 * Depths that the bay can read settle within a few steps, also on walls thicker than the bay is
 * deep. Depths that no bay of this width and these angles reads never settle. The solve then stops
 * here and returns its last step, and nothing in that size says that it did not settle.
 */
const DEPTH_SOLVE_STEPS = 100

/** How far the solve moves a stored depth to see how the two readings follow it. */
const SLOPE_PROBE_MM = 0.001

function difference(pair: BaySidePair, other: BaySidePair): BaySidePair {
  return { start: pair.start - other.start, end: pair.end - other.end }
}

function crossOfPairs(first: BaySidePair, second: BaySidePair): number {
  return first.start * second.end - first.end * second.start
}

/**
 * The move of the two stored depths that makes up for what the readings miss, by the slopes of the
 * readings at these depths. Where the readings do not tell the two depths apart, no such move
 * exists, and each depth moves by what its own side misses.
 */
function depthMove(
  readingsOf: (depths: BaySidePair) => BaySidePair,
  depths: BaySidePair,
  miss: BaySidePair,
): BaySidePair {
  const reads = readingsOf(depths)
  const byStart = difference(readingsOf({ ...depths, start: depths.start + SLOPE_PROBE_MM }), reads)
  const byEnd = difference(readingsOf({ ...depths, end: depths.end + SLOPE_PROBE_MM }), reads)
  const probes = crossOfPairs(byStart, byEnd) / SLOPE_PROBE_MM
  if (probes === 0) return miss
  return { start: crossOfPairs(miss, byEnd) / probes, end: crossOfPairs(byStart, miss) / probes }
}

/**
 * The canted or box bay whose two sides read the wanted depths. Its width and its angles stay. The
 * reading at one side moves with the angle of the front, so with both stored depths, and on thick
 * walls it can move by more than the depth does. Each step therefore follows the slopes of both
 * readings.
 */
export function withSideDepthsAtFace(
  bay: Bay,
  hostThickness: number,
  { face, sideDepths }: SideDepthsAtFace,
): Bay {
  const withDepths = ({ start, end }: BaySidePair): Bay => ({ ...bay, depth: start, endDepth: end })
  const readingsOf = (depths: BaySidePair) =>
    bayFaceMeasures(withDepths(depths), hostThickness, face).sideDepths
  let depths = centerlineDepths(bay)
  for (let step = 0; step < DEPTH_SOLVE_STEPS; step++) {
    const miss = difference(sideDepths, readingsOf(depths))
    if (Math.hypot(miss.start, miss.end) < DERIVED_COORDINATE_GRID_MM) break
    const move = depthMove(readingsOf, depths, miss)
    depths = { start: depths.start + move.start, end: depths.end + move.end }
  }
  return withDepths(depths)
}
