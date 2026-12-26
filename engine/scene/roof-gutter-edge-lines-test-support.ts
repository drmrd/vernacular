import * as THREE from 'three'

import type { Point, Roof, RoofSceneNode } from '../../core'
import { outsetHalfPlane } from '../../core/roof/roof-body'
import {
  gutteredGableRoof,
  HOUSE_GUTTER,
  hipRoofWithGutters,
} from '../../core/roof/roof-gutter-samples-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'

import { addEdgeOverlay } from './edge-overlay'
import { buildRoofGutters } from './roof-gutter-builder'
import { gutteredRoofNode } from './roof-gutter-node-test-support'
import { meshesOf } from './wall-test-support'

/** A line nearer than this to a plane at both of its ends is drawn on that plane. */
const IN_PLANE_MM = 0.5
/** Two points this near in plan, or in height at the floor, are the same place. */
export const SHARED_MM = 0.05

export type LineEnds = readonly [THREE.Vector3, THREE.Vector3]

/** One edge of a lining piece, and the piece that it belongs to. */
export interface PieceEdge {
  piece: number
  ends: LineEnds
}

export interface NamedPlane {
  name: string
  plane: THREE.Plane
}

export const TWO_MITERED_GUTTERS = hipRoofWithGutters({ south: HOUSE_GUTTER, west: HOUSE_GUTTER })

export interface LiningCase {
  gutters: string
  roof: Roof
  node: RoofSceneNode
}

export const liningCase = (gutters: string, roof: Roof): LiningCase => ({
  gutters,
  roof,
  node: gutteredRoofNode(roof),
})

export const LINING_CASES: LiningCase[] = [
  liningCase('one gutter along a full hip eave', hipRoofWithGutters({ south: HOUSE_GUTTER })),
  liningCase('gutters that stop at gable rakes', gutteredGableRoof()),
  liningCase('two gutters that miter open', TWO_MITERED_GUTTERS),
]

/** A point of the lining as the scene places it: plan x, height, and minus plan y. */
export const inScene = ({ x, y }: Point, height: number): THREE.Vector3 =>
  new THREE.Vector3(x, height, 0 - y)

/** The segments of a line geometry, in world space. */
function segmentsOf(geometry: THREE.BufferGeometry, matrixWorld: THREE.Matrix4): LineEnds[] {
  const positions = geometry.getAttribute('position')
  if (positions === undefined) return []
  const vertex = (at: number): THREE.Vector3 =>
    new THREE.Vector3().fromBufferAttribute(positions, at).applyMatrix4(matrixWorld)
  return Array.from({ length: positions.count / 2 }, (_, line) => [
    vertex(2 * line),
    vertex(2 * line + 1),
  ])
}

/** Every edge of each lining piece, read from its faces, whether a line is drawn on it or not. */
export function pieceEdgesOf(node: RoofSceneNode): PieceEdge[] {
  const group = buildRoofGutters(node, new NeutralMaterialProvider())
  group.updateMatrixWorld(true)
  return meshesOf(group).flatMap((mesh, piece) =>
    segmentsOf(new THREE.EdgesGeometry(mesh.geometry), mesh.matrixWorld).map((ends) => ({
      piece,
      ends,
    })),
  )
}

/** The lines that the edge overlay draws on the lining. */
export function drawnLinesOf(node: RoofSceneNode): LineEnds[] {
  const group = buildRoofGutters(node, new NeutralMaterialProvider())
  addEdgeOverlay(group)
  group.updateMatrixWorld(true)
  const lines: LineEnds[] = []
  group.traverse((object) => {
    if (object instanceof THREE.LineSegments) {
      lines.push(...segmentsOf(object.geometry, object.matrixWorld))
    }
  })
  return lines
}

/** The upright plane through two plan points. */
function uprightPlane(name: string, from: Point, to: Point): NamedPlane {
  const start = inScene(from, 0)
  const along = inScene(to, 0).sub(start)
  const normal = along.cross(new THREE.Vector3(0, 1, 0)).normalize()
  return { name, plane: new THREE.Plane().setFromNormalAndCoplanarPoint(normal, start) }
}

export function fasciaPlanesOf({ fascias }: RoofSceneNode): NamedPlane[] {
  return fascias.map(({ edgeId, from, to }) => uprightPlane(`${edgeId} fascia`, from, to))
}

/** True when every point stands on the outset line of one gable edge of the roof. */
function isOnRakeLine(roof: Roof, points: readonly Point[]): boolean {
  return roof.outline.some((edge, index) => {
    if (edge.kind !== 'gable') return false
    const { normal, offset } = outsetHalfPlane(roof, edge, index)
    return points.every(({ x, y }) => Math.abs(x * normal.x + y * normal.y - offset) < SHARED_MM)
  })
}

/** The planes of the eave ends on a rake; an end on the line of a wall is not one. */
export function eaveEndPlanesOf({ roof, node }: LiningCase): NamedPlane[] {
  return node.eaveEnds
    .filter((end) => end.kind === 'end' && isOnRakeLine(roof, end.corners))
    .map(({ edgeId, corners }) => {
      const [first] = corners
      const reach = (point: Point): number => Math.hypot(point.x - first.x, point.y - first.y)
      const farthest = corners.reduce<Point>(
        (far, point) => (reach(point) > reach(far) ? point : far),
        first,
      )
      return uprightPlane(`${edgeId} eave end`, first, farthest)
    })
}

/** A point of the scene as plan x, height, plan y, for a failure that can be read. */
const written = ({ x, y, z }: THREE.Vector3): string =>
  `(${x.toFixed(1)}, ${y.toFixed(1)}, ${(0 - z).toFixed(1)})`

export const writtenLine = ([from, to]: LineEnds): string => `${written(from)} ${written(to)}`

/** True when both ends of a line stand within a distance of a plane. */
export const liesIn = (
  ends: LineEnds,
  { plane }: NamedPlane,
  withinMm: number = IN_PLANE_MM,
): boolean => ends.every((end) => Math.abs(plane.distanceToPoint(end)) < withinMm)
