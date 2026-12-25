import type * as THREE from 'three'

import {
  createFloor,
  createWall,
  roofSceneNode,
  type Floor,
  type Point,
  type Roof,
  type RoofSceneNode,
  type Wall,
} from '../../core'
import { rectangleRoof } from '../../core/roof/joined-gable-end-walls-test-support'
import { oneStory, placedOf } from '../../core/roof/joined-roof-samples-test-support'
import { placedRoofBodies } from '../../core/roof/placed-roof-bodies'
import {
  SAMPLE_PITCH,
  SAMPLE_PLATE_HEIGHT_MM,
  SHED_KINDS,
  sampleRoof,
} from '../../core/roof/roof-samples-test-support'
import { othersOf } from '../../core/roof/visible-roof-faces-test-support'
import { lineIntersection } from '../../core/geometry/segment'
import { materialGroups } from '../testing'

import { surfaceTableOf } from './wall-surface-table'
import { meshesOf } from './wall-test-support'

export const WALL_MM = 200

/** A plan point with its height above the floor. */
export interface Spot extends Point {
  h: number
}

export interface Triangle {
  edgeId: string
  /** The face of the wall the triangle draws; null for its tops, bottoms, and ends. */
  side: 'outside' | 'inside' | null
  corners: readonly [Spot, Spot, Spot]
}

const ON_PLANE_MM = 0.05
const OVERLAP_MM = 0.1
const MIN_TWICE_AREA_MM2 = 1
const CORNERS = 3
const SHED_LENGTH_MM = 10000
const SHED_DEPTH_MM = 6000
/** How far the north side of the slanted shed stands east of the south side: 30 degrees of lean. */
const LEAN_MM = 3464
const HIP_OFFSET_MM = 100

type Vector = [number, number, number]

const vectorOf = (from: Spot, to: Spot): Vector => [to.x - from.x, to.y - from.y, to.h - from.h]
const dot = (a: Vector, b: Vector): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

export function normalOf([a, b, c]: Triangle['corners']): Vector {
  const [u, v] = [vectorOf(a, b), vectorOf(a, c)]
  return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
}

function trianglesOfMesh(mesh: THREE.Mesh): Triangle[] {
  const table = surfaceTableOf(mesh) ?? []
  const own = table.find((ref) => ref?.kind === 'gable-wall')
  if (own?.kind !== 'gable-wall') throw new Error('a gable wall mesh with no gable wall surface')
  const position = mesh.geometry.getAttribute('position')
  const index = mesh.geometry.getIndex()
  const spot = (offset: number): Spot => {
    const at = index === null ? offset : index.getX(offset)
    return { x: position.getX(at), y: -position.getZ(at), h: position.getY(at) }
  }
  return materialGroups(mesh.geometry).flatMap((group) => {
    const ref = table[group.materialIndex]
    const side = ref?.kind === 'gable-wall' ? ref.side : null
    return Array.from({ length: group.count / CORNERS }, (_, n): Triangle => {
      const start = group.start + n * CORNERS
      const corners = [spot(start), spot(start + 1), spot(start + 2)] as const
      return { edgeId: own.edgeId, side, corners }
    })
  })
}

/** Every triangle with an area that the gable walls draw. */
export function trianglesOf(group: THREE.Group): Triangle[] {
  return meshesOf(group)
    .flatMap(trianglesOfMesh)
    .filter(({ corners }) => Math.hypot(...normalOf(corners)) > MIN_TWICE_AREA_MM2)
}

type Flat = [number, number]

/** Whether two flat triangles share an area: no edge of either separates them. */
function flatOverlap(first: Flat[], second: Flat[]): boolean {
  return [first, second].every((shape) =>
    shape.every((from, n) => {
      const to = shape[(n + 1) % shape.length]!
      const length = Math.hypot(to[0] - from[0], to[1] - from[1])
      const axis: Flat = [(from[1] - to[1]) / length, (to[0] - from[0]) / length]
      const spanOf = (points: Flat[]): Flat => {
        const along = points.map((p) => p[0] * axis[0] + p[1] * axis[1])
        return [Math.min(...along), Math.max(...along)]
      }
      const [a, b] = [spanOf(first), spanOf(second)]
      return Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > OVERLAP_MM
    }),
  )
}

function shareAnArea(first: Triangle, second: Triangle): boolean {
  const normal = normalOf(first.corners)
  const length = Math.hypot(...normal)
  const offPlane = (spot: Spot): number => dot(normal, vectorOf(first.corners[0], spot)) / length
  if (second.corners.some((spot) => Math.abs(offPlane(spot)) > ON_PLANE_MM)) return false
  const sizes = normal.map(Math.abs)
  const dropped = sizes.indexOf(Math.max(...sizes))
  const flatten = ({ corners }: Triangle): Flat[] =>
    corners.map(({ x, y, h }) => [x, y, h].filter((_, axis) => axis !== dropped) as Flat)
  return flatOverlap(flatten(first), flatten(second))
}

const nameOf = ({ edgeId, side, corners }: Triangle): string =>
  `${edgeId} ${side ?? 'other'} ${corners.map(spotName).join(' ')}`

export const spotName = ({ x, y, h }: Spot): string =>
  [x, y, h].map((value) => String(Math.round(value))).join(',')

/**
 * Whether two triangles that are not wall faces have opposite normals. The gable walls are closed
 * solids wound outward, so two such triangles in one plane are where two solids touch.
 */
function isShutBetweenSolids(first: Triangle, second: Triangle): boolean {
  const areEnds = first.side === null && second.side === null
  return areEnds && dot(normalOf(first.corners), normalOf(second.corners)) < 0
}

/** The pairs of triangles that lie in one plane, share an area of it, and can be seen. */
export function coplanarOverlaps(triangles: readonly Triangle[]): string[] {
  return triangles.flatMap((first, n) =>
    triangles
      .slice(n + 1)
      .filter((second) => shareAnArea(first, second) && !isShutBetweenSolids(first, second))
      .map((second) => `${nameOf(first)} | ${nameOf(second)}`),
  )
}

export interface WallLayout {
  /** True puts each outside face on the roof outline; false centers each wall on it. */
  inside?: boolean
  /** True ends inside walls where their center lines cross, so that they join there. */
  joined?: boolean
  thickness?: Partial<Record<string, number>>
}

/** The center line of the wall under an edge, run from corner to corner of the outline. */
function centerLineUnder(roof: Roof, n: number, { inside, thickness }: WallLayout) {
  const edge = roof.outline[n]!
  const [from, to] = [edge.start, roof.outline[(n + 1) % roof.outline.length]!.start]
  const width = thickness?.[edge.id] ?? WALL_MM
  const shift = inside ? width / 2 : 0
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  const along = { x: (to.x - from.x) / length, y: (to.y - from.y) / length }
  const moved = ({ x, y }: Point): Point => ({ x: x - shift * along.y, y: y + shift * along.x })
  return { id: edge.id, width, along, from: moved(from), to: moved(to) }
}

function wallsUnder(roof: Roof, layout: WallLayout): Wall[] {
  const lines = roof.outline.map((_, n) => centerLineUnder(roof, n, layout))
  const starts = lines.map((line, n) => {
    const before = lines.at(n - 1)!
    if (!layout.joined) return line.from
    return lineIntersection(before.from, before.along, line.from, line.along)!
  })
  return lines.map(({ id, width, to }, n) => {
    const end = layout.joined ? starts[(n + 1) % starts.length]! : to
    return createWall(starts[n]!, end, { id: `wall-${id}`, thickness: width })
  })
}

export function floorUnder(roof: Roof, layout: WallLayout = {}): Floor {
  return createFloor('Ground', { id: 'f1', elevation: 0, walls: wallsUnder(roof, layout) })
}

export function nodeOnWalls(roof: Roof, layout: WallLayout = {}): RoofSceneNode {
  return roofSceneNode(roof, floorUnder(roof, layout))
}

/** The square shed beside a gable roof over the rectangle, which raises the walls under it. */
export function shedBeside(southWest: Point, northEast: Point): RoofSceneNode {
  const beside = rectangleRoof('beside', { southWest, northEast }, [
    'eave',
    'gable',
    'eave',
    'gable',
  ])
  const shed = sampleRoof(SHED_KINDS)
  const project = oneStory([shed, beside])
  const placed = placedOf(project, shed.id)
  const joined = { placed, others: othersOf(placedRoofBodies(project), placed) }
  return roofSceneNode(shed, floorUnder(shed), joined)
}

/** A shed whose east and west sides lean alike: 60 degrees in the north-east, 120 in the north-west. */
export function slantedShed(): Roof {
  const corners = [
    ['south', 0, 0],
    ['east', SHED_LENGTH_MM, 0],
    ['north', SHED_LENGTH_MM + LEAN_MM, SHED_DEPTH_MM],
    ['west', LEAN_MM, SHED_DEPTH_MM],
  ] as const
  return sampleRoof(SHED_KINDS, {
    outline: corners.map(([id, x, y]) => ({ id, start: { x, y }, kind: SHED_KINDS[id] })),
  })
}

/**
 * Gables to the east and north, eaves to the south and west, 100 mm wider than it is deep. The hip
 * line between the two slopes crosses the north wall 100 mm from the north-east corner.
 */
export function hipBesideCorner(): Roof {
  const kinds = { south: 'eave', east: 'gable', north: 'gable', west: 'eave' } as const
  const corners = [
    ['south', 0, 0],
    ['east', SHED_DEPTH_MM + HIP_OFFSET_MM, 0],
    ['north', SHED_DEPTH_MM + HIP_OFFSET_MM, SHED_DEPTH_MM],
    ['west', 0, SHED_DEPTH_MM],
  ] as const
  return sampleRoof(kinds, {
    outline: corners.map(([id, x, y]) => ({ id, start: { x, y }, kind: kinds[id] })),
  })
}

/** The top of a shed gable wall over a point: the roof rises from the south eave at y = 0. */
export const shedHeightAt = (y: number): number => SAMPLE_PLATE_HEIGHT_MM + SAMPLE_PITCH * y
