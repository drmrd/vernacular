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
 * Depths the bay can take settle within a few steps. Depths that no bay of this width and these
 * angles reads never settle, so the solve stops here and returns its last step for the bay rules
 * to refuse.
 */
const DEPTH_SOLVE_STEPS = 100

/**
 * The canted or box bay whose two sides read the wanted depths. Its width and its angles stay. The
 * reading at one side moves with the angle of the front, so with both stored depths. The solve
 * therefore corrects both by what the face still misses, step by step.
 */
export function withSideDepthsAtFace(
  bay: Bay,
  hostThickness: number,
  { face, sideDepths }: SideDepthsAtFace,
): Bay {
  let depths = centerlineDepths(bay)
  for (let step = 0; step < DEPTH_SOLVE_STEPS; step++) {
    const solved = { ...bay, depth: depths.start, endDepth: depths.end }
    const reads = bayFaceMeasures(solved, hostThickness, face).sideDepths
    const startMiss = sideDepths.start - reads.start
    const endMiss = sideDepths.end - reads.end
    if (Math.hypot(startMiss, endMiss) < DERIVED_COORDINATE_GRID_MM) break
    depths = { start: depths.start + startMiss, end: depths.end + endMiss }
  }
  return { ...bay, depth: depths.start, endDepth: depths.end }
}
