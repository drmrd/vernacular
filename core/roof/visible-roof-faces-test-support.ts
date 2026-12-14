import { expect } from 'vitest'
import { pointInPolygon } from '../geometry/polygon'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Roof } from '../model/roof'
import type { Point, Project } from '../model/types'
import { placedOf, VERTEX_TOLERANCE_MM } from './joined-roof-samples-test-support'
import { placedRoofBodies, type PlacedRoofBody } from './placed-roof-bodies'
import { distanceToSegment } from './roof-face-test-support'
import { roofFaces, type RoofFace } from './roof-faces'
import type { RoofPoint } from './roof-body'
import { isSamePointSet, planArea } from './roof-samples-test-support'
import { visibleRoofFaces } from './visible-roof-faces'

/** The decimal digits of an area check: an area of a snapped polygon is exact to a few mm2. */
export const AREA_PRECISION_DIGITS = -1
/** How far a corner height may differ from the plane height it is checked against. */
export const HEIGHT_CHECK_TOLERANCE_MM = 0.01

type Plan = Pick<Project, 'floors'>

/** Every placed body but the given one, which is found by its order since copies differ by identity. */
export function othersOf(
  allPlaced: readonly PlacedRoofBody[],
  placed: PlacedRoofBody,
): PlacedRoofBody[] {
  return allPlaced.filter((candidate) => candidate.order !== placed.order)
}

/** The visible faces of the placed body among all the other bodies of the project. */
export function visibleAmongOthers(project: Plan, placed: PlacedRoofBody): RoofFace[] {
  return visibleRoofFaces(placed, othersOf(placedRoofBodies(project), placed))
}

/** The visible faces of the roof with the given id among the other bodies of the project. */
export function visibleFacesOf(project: Plan, roofId: string): RoofFace[] {
  return visibleAmongOthers(project, placedOf(project, roofId))
}

/** The faces of the roof with the given id when it stands alone. */
export function wholeFacesOf(project: Plan, roofId: string): RoofFace[] {
  return roofFaces(placedOf(project, roofId).body)
}

/** The pieces of the face on the given edge. */
export function piecesOn(faces: readonly RoofFace[], edgeId: string): RoofFace[] {
  return faces.filter((face) => face.edgeId === edgeId)
}

/** The summed plan area of the pieces. */
export function piecesArea(pieces: readonly RoofFace[]): number {
  return pieces.reduce((sum, { corners }) => sum + planArea(corners), 0)
}

/** Whether the point lies in, or on the edge of, one of the pieces. */
export function liesInAPiece(pieces: readonly RoofFace[], point: Point): boolean {
  return pieces.some(({ corners }) => pointInPolygon(point, corners))
}

/** The distance from the point to the nearest edge of the polygon. */
function distanceToBoundary(point: Point, polygon: readonly Point[]): number {
  return Math.min(
    ...polygon.map((corner, index) =>
      distanceToSegment(point, corner, polygon[(index + 1) % polygon.length] ?? corner),
    ),
  )
}

/** Whether the point is in the polygon or no farther than the length tolerance outside it. */
export function liesWithin(point: Point, polygon: readonly Point[]): boolean {
  return pointInPolygon(point, polygon) || distanceToBoundary(point, polygon) <= LENGTH_TOLERANCE_MM
}

/** Whether the point is in the polygon and farther than the length tolerance from its boundary. */
export function liesStrictlyInside(point: Point, polygon: readonly Point[]): boolean {
  return pointInPolygon(point, polygon) && distanceToBoundary(point, polygon) > LENGTH_TOLERANCE_MM
}

/** Whether some piece has a corner at the expected place and height. */
export function hasCornerAt(pieces: readonly RoofFace[], expected: RoofPoint): boolean {
  return pieces.some(({ corners }) =>
    corners.some(
      (corner) =>
        Math.abs(corner.x - expected.x) <= VERTEX_TOLERANCE_MM &&
        Math.abs(corner.y - expected.y) <= VERTEX_TOLERANCE_MM &&
        Math.abs(corner.height - expected.height) <= HEIGHT_CHECK_TOLERANCE_MM,
    ),
  )
}

/** Expects one piece for each face of the whole roof, with the same corners in any order. */
export function expectUncutFaces(visible: readonly RoofFace[], whole: readonly RoofFace[]): void {
  expect(visible.map(({ edgeId }) => edgeId)).toEqual(whole.map(({ edgeId }) => edgeId))
  for (const [index, face] of whole.entries()) {
    expect(
      isSamePointSet(visible[index]?.corners ?? [], face.corners),
      `the corners of the face on ${face.edgeId}`,
    ).toBe(true)
  }
}

/** The roof with every corner moved by the given amount in x. */
export function roofMovedInX(roof: Roof, shiftMm: number): Roof {
  return {
    ...roof,
    outline: roof.outline.map((edge) => ({
      ...edge,
      start: { x: edge.start.x + shiftMm, y: edge.start.y },
    })),
  }
}
