import { distance } from '../geometry/point'
import { FULL_TURN_TOLERANCE_RAD, onOneLine, SUPPORTED_EXTENT_MM } from '../geometry/tolerance'
import { polygonArea } from '../geometry/polygon'
import { dot, leftPerp, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import { SURFACE_KEY_SEPARATOR } from '../model/paint'
import type { Roof, RoofEdge } from '../model/roof'
import { centeredSquare, roofFootprint } from './roof-body'

export const MINIMUM_ROOF_EDGES = 3
export const MINIMUM_ROOF_EDGE_LENGTH_MM = 1
export const MAXIMUM_ROOF_PITCH = 5
export const MAXIMUM_ROOF_OVERHANG_MM = 2000

/** The turning angles of a loop that goes around once add up to one full turn. */
const FULL_TURN_RAD = 2 * Math.PI

export function requireRule(holds: boolean, message: string): void {
  if (!holds) throw new Error(message)
}

function nextOf<T>(items: readonly T[], index: number, current: T): T {
  // The wrap-around index is in bounds for any item that has an index; the ??
  // only satisfies noUncheckedIndexedAccess and never runs.
  return items[(index + 1) % items.length] ?? current
}

/** The roof's corners in outline order. */
function cornersOf(outline: readonly RoofEdge[]): Point[] {
  return outline.map((edge) => edge.start)
}

/** Reversing the loop keeps each edge's id and kind and gives it the start of the edge after it. */
function reversedOutline(outline: readonly RoofEdge[]): RoofEdge[] {
  return outline
    .map((edge, index) => ({ ...edge, start: nextOf(outline, index, edge).start }))
    .reverse()
}

/** Roof paint keys join kind, roof id and edge id with a colon, so no id may contain one. */
function checkIdsHaveNoColon(roof: Roof): void {
  requireRule(
    ![roof.id, ...roof.outline.map((edge) => edge.id)].some((id) =>
      id.includes(SURFACE_KEY_SEPARATOR),
    ),
    'Roof and edge ids must not contain a colon (:)',
  )
}

function checkOutlineShape(outline: readonly RoofEdge[]): void {
  requireRule(outline.length >= MINIMUM_ROOF_EDGES, 'A roof needs at least three edges')
  requireRule(
    outline.every((edge) => Number.isFinite(edge.start.x) && Number.isFinite(edge.start.y)),
    'Every roof corner must be a finite point',
  )
  requireRule(
    new Set(outline.map((edge) => edge.id)).size === outline.length,
    'Roof edge ids must be unique within a roof',
  )
  const corners = cornersOf(outline)
  requireRule(
    corners.every(
      (corner, index) =>
        distance(corner, nextOf(corners, index, corner)) >= MINIMUM_ROOF_EDGE_LENGTH_MM,
    ),
    `Every roof edge must be at least ${MINIMUM_ROOF_EDGE_LENGTH_MM} mm long`,
  )
}

function cornerOnNeighborLine(before: Point, corner: Point, after: Point): boolean {
  // A zero-length segment at the corner asks whether the corner is within tolerance of the line
  // through its neighbors.
  return onOneLine(corner, corner, before, after)
}

function checkConvex(outline: readonly RoofEdge[]): void {
  const corners = cornersOf(outline)
  const turns = corners.map((corner, index) => {
    const next = nextOf(corners, index, corner)
    const after = nextOf(corners, index + 1, next)
    const vector = subtract(next, corner)
    const following = subtract(after, next)
    return {
      cross: dot(leftPerp(vector), following),
      along: dot(vector, following),
      onLine: cornerOnNeighborLine(corner, next, after),
    }
  })
  const turning = turns.reduce((sum, turn) => sum + Math.atan2(turn.cross, turn.along), 0)
  requireRule(
    turns.every((turn) => turn.cross > 0 && !turn.onLine) &&
      Math.abs(turning - FULL_TURN_RAD) <= FULL_TURN_TOLERANCE_RAD,
    'A roof outline must be strictly convex and go around once',
  )
}

function checkParameter(value: number, within: (value: number) => boolean, message: string): void {
  requireRule(Number.isFinite(value) && within(value), message)
}

function checkOverhang(value: number, name: string): void {
  checkParameter(
    value,
    (overhang) => overhang >= 0 && overhang <= MAXIMUM_ROOF_OVERHANG_MM,
    `The ${name} must be between 0 and ${MAXIMUM_ROOF_OVERHANG_MM} mm`,
  )
}

function checkHasEave(outline: readonly RoofEdge[]): void {
  requireRule(
    outline.some((edge) => edge.kind === 'eave'),
    'A roof needs at least one eave edge',
  )
}

function checkParameters(roof: Roof): void {
  checkParameter(
    roof.pitch,
    (pitch) => pitch > 0 && pitch <= MAXIMUM_ROOF_PITCH,
    `The pitch must be above 0 and at most ${MAXIMUM_ROOF_PITCH}`,
  )
  checkOverhang(roof.overhang, 'overhang')
  checkOverhang(roof.rakeOverhang, 'rake overhang')
  if (roof.plateHeight !== undefined) {
    checkParameter(roof.plateHeight, (height) => height > 0, 'The plate height must be above 0')
  }
}

/** A square twice the supported one, so the footprint is clipped to it only when it is far out. */
const WIDER_SQUARE = centeredSquare(2 * SUPPORTED_EXTENT_MM)

function withinSupportedExtent(point: Point): boolean {
  return Math.abs(point.x) <= SUPPORTED_EXTENT_MM && Math.abs(point.y) <= SUPPORTED_EXTENT_MM
}

/**
 * The footprint is convex and holds the outline, so its corners decide whether the square cuts it.
 * The outline corners are checked too: a roof wholly beyond the wider square clips to an empty
 * footprint, and `every` on an empty list passes.
 */
function checkSupportedExtent(roof: Roof): void {
  requireRule(
    cornersOf(roof.outline).every(withinSupportedExtent) &&
      roofFootprint(roof, WIDER_SQUARE).every(withinSupportedExtent),
    `Roof ${roof.id} leaves the supported extent of ${SUPPORTED_EXTENT_MM} mm`,
  )
}

/** The roof with its outline wound counterclockwise. Throws an Error that names the broken rule. */
export function checkedRoof(roof: Roof): Roof {
  checkIdsHaveNoColon(roof)
  checkOutlineShape(roof.outline)
  const clockwise = polygonArea(cornersOf(roof.outline)) < 0
  const outline = clockwise ? reversedOutline(roof.outline) : roof.outline
  checkConvex(outline)
  checkHasEave(outline)
  checkParameters(roof)
  const wound = clockwise ? { ...roof, outline } : roof
  checkSupportedExtent(wound)
  return wound
}

/** The wound roof that `checkedRoof` gives, or undefined for a roof that it rejects. */
export function acceptedRoof(roof: Roof): Roof | undefined {
  try {
    return checkedRoof(roof)
  } catch {
    return undefined
  }
}
