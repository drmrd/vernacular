import { toDegrees } from '../environment/angle-units'
import { withoutUnsetKeys } from '../elements/project-slices'
import { DERIVED_COORDINATE_GRID_MM } from '../geometry/tolerance'
import type { Bay } from '../model/bay'
import { withSideDepthsAtFace } from './bay-depth-solve'
import { bayAtFace, bayFaceMeasures, type BayFace } from './bay-face-measures'
import {
  type BaySidePair,
  bayForm,
  centerlineDepths,
  frontLength,
  frontRun,
  sideAngles,
} from './bay-facets'

/** A measure that a person types for a bay, read along one face of its walls. */
export interface TypedBayMeasure {
  readonly face: BayFace
  readonly measure:
    | 'depth'
    | 'width'
    | 'front'
    | 'startSide'
    | 'endSide'
    | 'sides'
    | 'startDepth'
    | 'endDepth'
    | 'startAngle'
    | 'endAngle'
    | 'angles'
  /** Millimeters, or degrees for the three angle measures. */
  readonly value: number
}

/**
 * The degrees of a side of this length. No side is shorter than the depth of its bay, so such a
 * length gives a square side, which the bay rules refuse for a canted bay.
 */
function angleOfSide(length: number, depth: number): number {
  return toDegrees(Math.asin(Math.max(-1, Math.min(1, depth / length))))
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
 * the stored values by what the face still misses. A bow has no front and no sides, so every
 * other measure typed on a bow leaves it as it was.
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
 * How much wider a bay gets when its front takes this length and its sides stay. The front of a bay
 * with two depths is longer than its run along the host wall. A front shorter than the difference
 * between the depths has no run, and one below zero runs backward. The bay rules refuse both. They
 * measure the front at the centerlines, which can be longer than at the face, so a length below zero
 * is taken there.
 */
function widthMoveOfFront(bay: Bay, atFace: Bay, length: number): number {
  const measured = length < 0 ? bay : atFace
  if (measured.endDepth === undefined) return length - frontLength(measured)
  const { along, out } = frontRun(measured)
  return Math.sign(length) * Math.sqrt(Math.max(0, length ** 2 - out ** 2)) - along
}

/** The bay with the width and the angles that the typed measure gives it, and its depths as stored. */
function withTypedWidthOrAngles(bay: Bay, atFace: Bay, { measure, value }: TypedBayMeasure): Bay {
  const depths = centerlineDepths(atFace)
  const endSideAngle = bay.endSideAngle ?? bay.sideAngle
  switch (measure) {
    case 'width':
      return { ...bay, width: bay.width + (value - atFace.width) }
    case 'front':
      return { ...bay, width: bay.width + widthMoveOfFront(bay, atFace, value) }
    case 'startSide':
      return withSideAngles(bay, angleOfSide(value, depths.start), endSideAngle)
    case 'endSide':
      return withSideAngles(bay, bay.sideAngle, angleOfSide(value, depths.end))
    case 'sides':
      return withSideAngles(bay, angleOfSide(value, depths.start), undefined)
    case 'startAngle':
      return withSideAngles(bay, value, endSideAngle)
    case 'endAngle':
      return withSideAngles(bay, bay.sideAngle, value)
    case 'angles':
      return withSideAngles(bay, value, undefined)
    default:
      return bay
  }
}

function withSideAngles(
  bay: Bay,
  sideAngle: number | undefined,
  endSideAngle: number | undefined,
): Bay {
  return withoutUnsetKeys<Bay>({ ...bay, sideAngle, endSideAngle })
}

/** How far the typed measure moves the depth that each side reads. */
function sideDepthMoves(atFace: Bay, { measure, value }: TypedBayMeasure): BaySidePair {
  const { start, end } = centerlineDepths(atFace)
  switch (measure) {
    case 'depth': {
      const move = value - Math.max(start, end)
      return { start: move, end: move }
    }
    case 'startDepth':
      return { start: value - start, end: 0 }
    case 'endDepth':
      return { start: 0, end: value - end }
    default:
      return { start: 0, end: 0 }
  }
}

/**
 * The canted bay or the box that reads the typed value at that face, with each side as deep as it
 * read before unless its depth was typed. The front of a bay with one depth runs along the host
 * wall, so its depth moves by the same amount at the centerline as at the face. It takes a second
 * depth only when the depth of one side is typed.
 */
function sidedBayFromFaceMeasure(bay: Bay, hostThickness: number, typed: TypedBayMeasure): Bay {
  const atFace = bayAtFace(bay, hostThickness, typed.face)
  const shaped = withTypedWidthOrAngles(bay, atFace, typed)
  const moves = sideDepthMoves(atFace, typed)
  const isOneSideDepth = typed.measure === 'startDepth' || typed.measure === 'endDepth'
  if (bay.endDepth === undefined && !isOneSideDepth) {
    return { ...shaped, depth: bay.depth + moves.start }
  }
  const shown = centerlineDepths(atFace)
  return withSideDepthsAtFace(shaped, hostThickness, {
    face: typed.face,
    sideDepths: { start: shown.start + moves.start, end: shown.end + moves.end },
  })
}

/** The bay with one depth, which reads as the greater depth of the given bay does at that face. */
function withGreaterDepth(bay: Bay, hostThickness: number, face: BayFace): Bay {
  const { depth } = bayFaceMeasures(bay, hostThickness, face)
  const oneDepth = withoutUnsetKeys<Bay>({ ...bay, endDepth: undefined })
  return sidedBayFromFaceMeasure(oneDepth, hostThickness, { face, measure: 'depth', value: depth })
}

/** The sides of a box stand square to the wall: the length of a side is its depth. */
function boxFromFaceMeasure(bay: Bay, hostThickness: number, typed: TypedBayMeasure): Bay {
  switch (typed.measure) {
    case 'startAngle':
    case 'endAngle':
    case 'angles':
      return bay
    case 'startSide':
      return sidedBayFromFaceMeasure(bay, hostThickness, { ...typed, measure: 'startDepth' })
    case 'endSide':
      return sidedBayFromFaceMeasure(bay, hostThickness, { ...typed, measure: 'endDepth' })
    case 'sides': {
      const oneDepth = withGreaterDepth(bay, hostThickness, typed.face)
      return sidedBayFromFaceMeasure(oneDepth, hostThickness, { ...typed, measure: 'depth' })
    }
    default:
      return sidedBayFromFaceMeasure(bay, hostThickness, typed)
  }
}

/** A length typed for both sides of a canted bay gives them one angle and the greater depth. */
function cantedBayFromFaceMeasure(bay: Bay, hostThickness: number, typed: TypedBayMeasure): Bay {
  const sized = typed.measure === 'sides' ? withGreaterDepth(bay, hostThickness, typed.face) : bay
  return sidedBayFromFaceMeasure(sized, hostThickness, typed)
}

/** The bay that reads the typed value at that face. The bay rules are not checked here. */
export function bayFromFaceMeasure(bay: Bay, hostThickness: number, typed: TypedBayMeasure): Bay {
  if (bayForm(bay) === 'bow') return bowFromFaceMeasure(bay, hostThickness, typed)
  return sideAngles(bay) === undefined
    ? boxFromFaceMeasure(bay, hostThickness, typed)
    : cantedBayFromFaceMeasure(bay, hostThickness, typed)
}
