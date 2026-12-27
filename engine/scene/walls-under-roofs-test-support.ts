import * as THREE from 'three'

import {
  floorIdOf,
  nodesOf,
  porchKind,
  raisedCover,
  roofKind,
  sceneGraphOf,
  wallHeight,
  worldToPlan,
  type Point,
  type RoofPoint,
  type RoofSceneNode,
  type SceneGraph,
  type WallSceneNode,
} from '../../core'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { readPositions } from '../testing'

import { edgeOverlayLines, type OverlayLine } from './edge-overlay-lines-test-support'
import { buildFloorWalls } from './wall-builder'
import { drawnTriangles, UNDER_THE_ROOF } from './wall-top-cut-test-support'

/**
 * Mesh corners are 32-bit numbers, so a height is compared to a hundredth of a millimeter. A point
 * nearer than this to the edge of a piece of roof is on the edge and not under the piece.
 */
const NEAR_MM = 0.01
const HUNDREDTHS = 100
/** A line that is under a piece of roof for less than this only touches the edge of the piece. */
const SHORTEST_LINE_MM = 1
const TOP_ROLE = 'top'
export const FILL_NAME = 'junction fill'

/** A convex flat piece of roof surface or of wall mesh: plan corners with their heights. */
type Piece = readonly RoofPoint[]

/** A piece of the roof surface over the walls of one floor, with the plane it lies in. */
interface RoofPiece {
  corners: Piece
  heightOver(point: Point): number
}

/** The walls of one floor as the 3D view builds them, under the roof surface that is over them. */
interface BuiltFloor {
  walls: readonly WallSceneNode[]
  meshes: readonly THREE.Mesh[]
  /** Heights are measured from this floor, like the heights of its wall meshes. */
  cover: readonly RoofPiece[]
}

function roofsOf(graph: SceneGraph): RoofSceneNode[] {
  const onPorches = nodesOf(graph, porchKind).flatMap((porch) => (porch.roof ? [porch.roof] : []))
  return [...nodesOf(graph, roofKind), ...onPorches]
}

/** Whether the graph holds a roof, on a house or on a porch. */
export function hasRoof(graph: SceneGraph): boolean {
  return roofsOf(graph).length > 0
}

const cross = (a: Point, b: Point): number => a.x * b.y - a.y * b.x
const between = (from: Point, to: Point): Point => ({ x: to.x - from.x, y: to.y - from.y })

/** The height over a plan point of the plane through the corners of a flat piece. */
function planeThrough(corners: Piece): (point: Point) => number {
  const origin = corners[0]!
  let widest = { u: origin, v: origin, area: 0 }
  corners.slice(1, -1).forEach((u, index) => {
    const v = corners[index + 2]!
    const area = cross(between(origin, u), between(origin, v))
    if (Math.abs(area) > Math.abs(widest.area)) widest = { u, v, area }
  })
  const { u, v, area } = widest
  // A piece with no area is over no ground, so nothing can stand above it.
  if (area === 0) return () => Infinity
  return (point) => {
    const along = cross(between(origin, point), between(origin, v)) / area
    const across = cross(between(origin, u), between(origin, point)) / area
    return origin.height + along * (u.height - origin.height) + across * (v.height - origin.height)
  }
}

/** The roof surface over the walls of a floor: the roofs of its story and of the stories above. */
function coverOver(graph: SceneGraph, elevation: number): RoofPiece[] {
  const elevationOf = new Map(graph.nodes.map((floor) => [floorIdOf(floor), floor.elevation]))
  return roofsOf(graph).flatMap((roof) => {
    const rise = (elevationOf.get(roof.floorId) ?? 0) - elevation
    if (rise < 0) return []
    return raisedCover(roof.wallCover ?? [], rise).map((corners) => ({
      corners,
      heightOver: planeThrough(corners),
    }))
  })
}

function builtFloors(graph: SceneGraph): BuiltFloor[] {
  return graph.nodes.flatMap((floor) => {
    const walls = graph.walls.filter((wall) => wall.floorId === floorIdOf(floor))
    if (walls.length === 0) return []
    const openings = graph.openings.filter((opening) => opening.floorId === floorIdOf(floor))
    const group = buildFloorWalls({ walls, openings, materials: new NeutralMaterialProvider() })
    const meshes: THREE.Mesh[] = []
    group.traverse((object) => {
      if (object instanceof THREE.Mesh) meshes.push(object)
    })
    return [{ walls, meshes, cover: coverOver(graph, floor.elevation) }]
  })
}

/** The wall a mesh belongs to, or undefined for the fill of a junction, which belongs to none. */
function wallIdOf(mesh: THREE.Mesh): string | undefined {
  const id: unknown = mesh.userData.entityId
  return typeof id === 'string' ? id : undefined
}

/** How deep inside each side of a convex piece a plan point is: negative on the outer side. */
function depthsInside(piece: Piece, point: Point): number[] {
  const doubleArea = piece.reduce(
    (sum, from, index) => sum + cross(from, piece[(index + 1) % piece.length]!),
    0,
  )
  return piece.flatMap((from, index) => {
    const side = between(from, piece[(index + 1) % piece.length]!)
    const length = Math.hypot(side.x, side.y)
    if (length < NEAR_MM) return []
    return [(Math.sign(doubleArea) * cross(side, between(from, point))) / length]
  })
}

/** The part of the run from `from` to `to` that is under the piece, as two fractions of the run. */
function partUnder(piece: Piece, from: Point, to: Point): [number, number] | undefined {
  const atEnd = depthsInside(piece, to)
  let first = 0
  let last = 1
  depthsInside(piece, from).forEach((depth, index) => {
    const change = atEnd[index]! - depth
    const crossing = (NEAR_MM - depth) / change
    if (change > 0) first = Math.max(first, crossing)
    else if (change < 0) last = Math.min(last, crossing)
    else if (depth < NEAR_MM) last = -1
  })
  return first <= last ? [first, last] : undefined
}

/** How far the edge of a triangle from `from` to `to` rises above the piece of roof over it. */
function riseOfEdgeAbove(roof: RoofPiece, from: RoofPoint, to: RoofPoint): number[] {
  const part = partUnder(roof.corners, from, to)
  if (part === undefined) return []
  return part.map((fraction) => {
    const point = {
      x: from.x + fraction * (to.x - from.x),
      y: from.y + fraction * (to.y - from.y),
    }
    return from.height + fraction * (to.height - from.height) - roof.heightOver(point)
  })
}

/** How far the triangle rises above each corner of the piece of roof that is over its inside. */
function riseAboveCorners(roof: RoofPiece, triangle: Piece): number[] {
  const under = roof.corners.filter((corner) => {
    const depths = depthsInside(triangle, corner)
    return depths.length === triangle.length && depths.every((depth) => depth >= NEAR_MM)
  })
  return under.map((corner) => planeThrough(triangle)(corner) - corner.height)
}

/**
 * The most that a triangle rises above a piece of roof, over the ground under both. Both are flat,
 * so the most is at a corner of that ground: where an edge of the triangle enters or leaves the
 * piece, at a corner of the triangle, or at a corner of the piece.
 */
function riseAbove(roof: RoofPiece, triangle: Piece): number {
  const alongEdges = triangle.flatMap((from, index) =>
    riseOfEdgeAbove(roof, from, triangle[(index + 1) % triangle.length]!),
  )
  return Math.max(...alongEdges, ...riseAboveCorners(roof, triangle))
}

/** The triangles that a mesh draws, or only those of one surface role. */
function trianglesOf(mesh: THREE.Mesh, role?: string): Piece[] {
  return drawnTriangles(mesh)
    .filter((triangle) => role === undefined || triangle.role === role)
    .map(({ corners }) => corners.map((corner) => ({ ...worldToPlan(corner), height: corner.y })))
}

function mostAboveTheRoof(mesh: THREE.Mesh, cover: readonly RoofPiece[]): number {
  const rises = trianglesOf(mesh).flatMap((triangle) =>
    cover.map((roof) => riseAbove(roof, triangle)),
  )
  return rises.reduce((most, rise) => Math.max(most, rise), -Infinity)
}

const toHundredths = (length: number): number => Math.round(length * HUNDREDTHS) / HUNDREDTHS

/** A wall mesh that stands above the roof over it, and by how many millimeters at the most. */
export interface MeshAboveTheRoof {
  /** The id of the wall of the mesh; a junction fill has none and is named as what it is. */
  mesh: string
  by: number
}

/**
 * The meshes of walls, junction fills, and head bands with a point above the roof surface over
 * that point, checked over the whole of each triangle and not only at its corners.
 */
export function meshesAboveTheRoof(graph: SceneGraph): MeshAboveTheRoof[] {
  return builtFloors(graph).flatMap(({ meshes, cover }) =>
    meshes.flatMap((mesh) => {
      const by = toHundredths(mostAboveTheRoof(mesh, cover))
      return by > NEAR_MM ? [{ mesh: wallIdOf(mesh) ?? FILL_NAME, by }] : []
    }),
  )
}

function centroidOf(triangle: Piece): RoofPoint {
  const mean = (pick: (corner: RoofPoint) => number): number =>
    triangle.reduce((sum, corner) => sum + pick(corner), 0) / triangle.length
  return { x: mean(({ x }) => x), y: mean(({ y }) => y), height: mean(({ height }) => height) }
}

/** The height of a top over a point: the flat height, or just under a roof that is lower. */
function topOver(point: Point, flat: number, cover: readonly RoofPiece[]): number {
  const over = cover.filter(({ corners }) =>
    depthsInside(corners, point).every((depth) => depth > -NEAR_MM),
  )
  const lowest = Math.min(flat, ...over.map((roof) => roof.heightOver(point)))
  return flat - lowest > NEAR_MM ? lowest - UNDER_THE_ROOF : flat
}

/**
 * The height of the top of a mesh that no roof cuts. A junction fill and a head band that names no
 * wall take the height of the tallest wall of their floor.
 */
function flatHeightOf(mesh: THREE.Mesh, walls: readonly WallSceneNode[]): number {
  const own = walls.find((wall) => wall.id === wallIdOf(mesh))
  return own === undefined ? Math.max(...walls.map(wallHeight)) : wallHeight(own)
}

/**
 * The meshes with a top triangle that is too high or too low, by name. A triangle is compared at
 * its centroid, because a corner at a step has two right heights.
 */
export function meshesWithAWrongTop(graph: SceneGraph): string[] {
  return builtFloors(graph).flatMap(({ walls, meshes, cover }) =>
    meshes.flatMap((mesh) => {
      const flat = flatHeightOf(mesh, walls)
      const wrong = trianglesOf(mesh, TOP_ROLE)
        .map(centroidOf)
        .some((middle) => Math.abs(middle.height - topOver(middle, flat, cover)) > NEAR_MM)
      return wrong ? [wallIdOf(mesh) ?? FILL_NAME] : []
    }),
  )
}

/** Whether the line runs under a piece of roof with no more than the gap of a cut between them. */
function runsAlongTheRoof({ from, to }: OverlayLine, cover: readonly RoofPiece[]): boolean {
  const planLength = Math.hypot(to.x - from.x, to.y - from.y)
  return cover.some((roof) => {
    const [first, last] = partUnder(roof.corners, from, to) ?? [0, 0]
    if ((last - first) * planLength < SHORTEST_LINE_MM) return false
    return riseOfEdgeAbove(roof, from, to).every((rise) => rise > -UNDER_THE_ROOF - NEAR_MM)
  })
}

/**
 * How many lines the edge overlay draws just under the roof along the lowered part of the tops, by
 * the name of the mesh. A mesh without such a line is left out. A line at the full height of a wall
 * can lie in the roof where the roof cuts nothing: along a plate line on the outer face of the wall.
 */
export function linesDrawnAlongTheRoof(graph: SceneGraph): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const { walls, meshes, cover } of builtFloors(graph)) {
    for (const mesh of meshes) {
      const flat = flatHeightOf(mesh, walls)
      const isLowered = ({ from, to }: OverlayLine): boolean =>
        Math.min(from.height, to.height) < flat - NEAR_MM
      const drawn = edgeOverlayLines(mesh).filter(
        (line) => isLowered(line) && runsAlongTheRoof(line, cover),
      ).length
      const name = wallIdOf(mesh) ?? FILL_NAME
      if (drawn > 0) counts[name] = (counts[name] ?? 0) + drawn
    }
  }
  return counts
}

function lowestTopCorner(meshes: readonly THREE.Mesh[]): number {
  const corners = meshes.flatMap((mesh) => trianglesOf(mesh, TOP_ROLE).flat())
  return Math.min(...corners.map((corner) => corner.height))
}

/**
 * The walls with a top that is not flat at the wall height, by wall id: how far the lowest corner
 * of the top is below the flat height, in millimeters.
 */
export function cutWallTops(graph: SceneGraph): Record<string, number> {
  const drops = builtFloors(graph).flatMap(({ walls, meshes }) =>
    walls.map((wall): [string, number] => {
      const own = meshes.filter((mesh) => wallIdOf(mesh) === wall.id)
      return [wall.id, toHundredths(wallHeight(wall) - lowestTopCorner(own))]
    }),
  )
  return Object.fromEntries(drops.filter(([, drop]) => Math.abs(drop) > NEAR_MM))
}

/** The corners of the meshes of each wall, by wall id, in the order the builder draws them. */
export function wallMeshCorners(graph: SceneGraph): Map<string, number[]> {
  const corners = new Map<string, number[]>()
  for (const { meshes } of builtFloors(graph)) {
    for (const mesh of meshes) {
      const id = wallIdOf(mesh) ?? FILL_NAME
      const drawn = readPositions(mesh.geometry).flatMap(({ x, y, z }) => [x, y, z])
      corners.set(id, [...(corners.get(id) ?? []), ...drawn])
    }
  }
  return corners
}

function withFlatTop(wall: WallSceneNode): WallSceneNode {
  const flat = { ...wall }
  delete flat.topCut
  return flat
}

/** The graph with the same walls, none of them cut by a roof. */
export function withFlatWallTops(graph: SceneGraph): SceneGraph {
  return sceneGraphOf({ ...graph, walls: graph.walls.map(withFlatTop) })
}
