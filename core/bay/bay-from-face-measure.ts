import { toDegrees } from '../environment/angle-units'
import { DERIVED_COORDINATE_GRID_MM } from '../geometry/tolerance'
import type { Bay } from '../model/bay'
import { withSideDepthsAtFace } from './bay-depth-solve'
import { bayAtFace, bayFaceMeasures, type BayFace } from './bay-face-measures'
import {
  type BaySidePair,
  bayForm,
  centerlineDepths,
  frontRun,
  sideAngles,
  SQUARE_DEGREES,
  withOneDepth,
  withSideAngles,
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
 *
 * A typed value that is 0 or less is stored as 0 for the bay rules to refuse. The solve could find a
 * bow that reads such a value at the face and still passes the rules, which measure the centerlines.
 */
function bowFromFaceMeasure(bay: Bay, hostThickness: number, typed: TypedBayMeasure): Bay {
  if (typed.measure !== 'depth' && typed.measure !== 'width') return bay
  if (typed.value <= 0) return { ...bay, [typed.measure]: 0 }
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
 * with two depths is longer than its run along the host wall. A front no longer than the difference
 * between the depths has no run at the face, and a length below zero runs backward. The bay rules
 * measure the front at the centerlines, where it can still run far enough to pass. Such a length
 * therefore sets the run there, for the rules to refuse.
 */
function widthMoveOfFront(bay: Bay, atFace: Bay, length: number): number {
  const { along, out } = frontRun(atFace)
  if (length <= Math.abs(out)) return Math.min(length, 0) - frontRun(bay).along
  return Math.sqrt(length ** 2 - out ** 2) - along
}

/**
 * The stored width of a bay that reads this width at the face. The bay rules measure the width at
 * the centerlines, where walls thick enough can bring a width of 0 or less at the face above their
 * least width. Such a width is stored as typed, for the rules to refuse.
 */
function storedWidthOfTyped(bay: Bay, atFace: Bay, width: number): number {
  return width > 0 ? bay.width + (width - atFace.width) : width
}

/** The angle that each side is drawn at. A canted bay from a file can lack its angles. */
function drawnSideAngles(bay: Bay): BaySidePair {
  const start = bay.sideAngle ?? SQUARE_DEGREES
  return { start, end: bay.endSideAngle ?? start }
}

/** The bay with the width and the angles that the typed measure gives it, and its depths as stored. */
function withTypedWidthOrAngles(bay: Bay, atFace: Bay, { measure, value }: TypedBayMeasure): Bay {
  const depths = centerlineDepths(atFace)
  const angles = drawnSideAngles(bay)
  switch (measure) {
    case 'width':
      return { ...bay, width: storedWidthOfTyped(bay, atFace, value) }
    case 'front':
      return { ...bay, width: bay.width + widthMoveOfFront(bay, atFace, value) }
    case 'startSide':
      return withSideAngles(bay, angleOfSide(value, depths.start), angles.end)
    case 'endSide':
      return withSideAngles(bay, angles.start, angleOfSide(value, depths.end))
    case 'sides':
      return withSideAngles(bay, angleOfSide(value, depths.start), undefined)
    case 'startAngle':
      return withSideAngles(bay, value, angles.end)
    case 'endAngle':
      return withSideAngles(bay, angles.start, value)
    case 'angles':
      return withSideAngles(bay, value, undefined)
    default:
      return bay
  }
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
 * The bay with a typed depth of 0 or less stored as typed, or undefined for every other typed value.
 * The bay rules measure the depth at the centerlines, where bay walls of another thickness than the
 * host wall can bring such a depth above their least depth. The rules refuse it as typed.
 */
function withDepthToRefuse(bay: Bay, { measure, value }: TypedBayMeasure): Bay | undefined {
  if (value > 0) return undefined
  switch (measure) {
    case 'depth':
      return { ...withOneDepth(bay), depth: value }
    case 'startDepth':
      return { ...bay, depth: value, endDepth: centerlineDepths(bay).end }
    case 'endDepth':
      return { ...bay, endDepth: value }
    default:
      return undefined
  }
}

/**
 * The canted bay or the box that reads the typed value at that face, with each side as deep as it
 * read before unless its depth was typed. The front of a bay with one depth runs along the host
 * wall, so its depth moves by the same amount at the centerline as at the face. It takes a second
 * depth only when the depth of one side is typed.
 */
function sidedBayFromFaceMeasure(bay: Bay, hostThickness: number, typed: TypedBayMeasure): Bay {
  const refused = withDepthToRefuse(bay, typed)
  if (refused !== undefined) return refused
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
  return sidedBayFromFaceMeasure(withOneDepth(bay), hostThickness, {
    face,
    measure: 'depth',
    value: depth,
  })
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
