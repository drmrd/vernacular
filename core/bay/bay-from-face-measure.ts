import { toDegrees } from '../environment/angle-units'
import { withoutUnsetKeys } from '../elements/project-slices'
import { DERIVED_COORDINATE_GRID_MM } from '../geometry/tolerance'
import type { Bay } from '../model/bay'
import { bayAtFace, bayFaceMeasures, type BayFace } from './bay-face-measures'
import { bayForm, frontLength, sideAngles } from './bay-facets'

/** A measure that a person types for a bay, read along one face of its walls. */
export interface TypedBayMeasure {
  readonly face: BayFace
  readonly measure: 'depth' | 'width' | 'front' | 'startSide' | 'endSide' | 'sides'
  /** In millimeters. */
  readonly value: number
}

/**
 * The degrees of a side of this length. No side is shorter than the depth of its bay, so such a
 * length gives a square side, which the bay rules refuse for a canted bay.
 */
function angleOfSide(length: number, depth: number): number {
  return toDegrees(Math.asin(Math.max(-1, Math.min(1, depth / length))))
}

/** The stored angle of the end side once a length is typed for the start side, or for both. */
function endSideAngleBesideStart(bay: Bay, measure: 'startSide' | 'sides'): number | undefined {
  return measure === 'sides' ? undefined : (bay.endSideAngle ?? bay.sideAngle)
}

/**
 * Sizes the bow can take settle within a few steps. A typed value that no size of the bow reads
 * never settles, so the solve stops here. Its last step can be a bow that the bay rules accept but
 * that does not read the typed value, which `bayFromTypedMeasure` refuses.
 */
const BOW_SOLVE_STEPS = 100

/**
 * The bow that reads the typed value at that face and keeps the other of its width and depth as
 * shown. The face of a bow moves with both, so the stored size is found by steps that each correct
 * the stored values by what the face still misses. A bow has no front and no sides, so a front or a
 * side typed on a bow leaves it as it was.
 */
function bowFromFaceMeasure(bay: Bay, hostThickness: number, typed: TypedBayMeasure): Bay {
  if (typed.measure !== 'depth' && typed.measure !== 'width') return bay
  const shown = bayFaceMeasures(bay, hostThickness, typed.face)
  const target =
    typed.measure === 'depth'
      ? { width: shown.width, depth: typed.value }
      : { width: typed.value, depth: shown.depth }
  let solved = bay
  for (let step = 0; step < BOW_SOLVE_STEPS; step++) {
    const reads = bayFaceMeasures(solved, hostThickness, typed.face)
    const widthMiss = target.width - reads.width
    const depthMiss = target.depth - reads.depth
    if (Math.hypot(widthMiss, depthMiss) < DERIVED_COORDINATE_GRID_MM) break
    solved = { ...solved, width: solved.width + widthMiss, depth: solved.depth + depthMiss }
  }
  return solved
}

/**
 * The canted bay or the box that reads the typed value at that face. A depth keeps the width and
 * the angles, a front or a width moves only the width, a side moves only its own angle, and a
 * length typed for both sides gives them one angle. The sides of a box stand square to the wall, so
 * a side typed on a box leaves it as it was.
 */
function sidedBayFromFaceMeasure(bay: Bay, hostThickness: number, typed: TypedBayMeasure): Bay {
  const { value } = typed
  const isSide = ['startSide', 'endSide', 'sides'].includes(typed.measure)
  if (isSide && sideAngles(bay) === undefined) return bay
  const atFace = bayAtFace(bay, hostThickness, typed.face)
  switch (typed.measure) {
    case 'depth':
      return { ...bay, depth: bay.depth + (value - atFace.depth) }
    case 'width':
      return { ...bay, width: bay.width + (value - atFace.width) }
    case 'front':
      return { ...bay, width: bay.width + (value - frontLength(atFace)) }
    case 'startSide':
    case 'sides':
      return withoutUnsetKeys<Bay>({
        ...bay,
        sideAngle: angleOfSide(value, atFace.depth),
        endSideAngle: endSideAngleBesideStart(bay, typed.measure),
      })
    case 'endSide':
      return { ...bay, endSideAngle: angleOfSide(value, atFace.depth) }
  }
}

/** The bay that reads the typed value at that face. The bay rules are not checked here. */
export function bayFromFaceMeasure(bay: Bay, hostThickness: number, typed: TypedBayMeasure): Bay {
  return bayForm(bay) === 'bow'
    ? bowFromFaceMeasure(bay, hostThickness, typed)
    : sidedBayFromFaceMeasure(bay, hostThickness, typed)
}
