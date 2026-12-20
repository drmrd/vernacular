import * as THREE from 'three'
import { pointInPolygon } from '../../core'
import type { Point, RoomSceneNode } from '../../core'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { materialGroups, readNormals, readPositions } from '../testing'
import { buildRoomShell } from './room-builder'
import { floorMeshesOf } from './room-cut-test-support'

/** The pull of a slab side face inboard of its boundary edge (ADR-0150). */
export const SIDE_FACE_INSET_MM = 0.1

const VERTICES_PER_SIDE_FACE = 6
const SAME_POINT_MM = 0.001
const PLANE_TOLERANCE_MM = 0.01
const ALONG_EDGE_TOLERANCE_MM = 2 * SIDE_FACE_INSET_MM
const BEHIND_FACE_MM = SIDE_FACE_INSET_MM / 2
const BEYOND_BOUNDARY_MM = 2 * SIDE_FACE_INSET_MM
const SOLID_SIDE_PROBE_MM = 0.5
const SAME_DIRECTION = 0.99
const ZERO_DISTANCE_MM = SIDE_FACE_INSET_MM / 2
const MIN_SHARED_RUN_MM = 1
const EDGES_PER_CORNER = 2

/** One piece of the slab footprint: an outline and the holes cut out of it. */
export interface SolidPiece {
  readonly outline: readonly Point[]
  readonly holes: readonly (readonly Point[])[]
}

/** One vertical side face of the slab, in plan coordinates (world z is plan y negated). */
export interface SideFace {
  readonly start: Point
  readonly end: Point
  /** The unit direction the winding of the face points to, in plan. */
  readonly winding: Point
  /** The unit direction the vertex normals of the face point to, in plan. */
  readonly normal: Point
  readonly bottom: number
  readonly top: number
}

/**
 * The footprint whose edges carry side faces: the pieces of `cut.outer`, holes included, or
 * the outer outline of a room that no stack cuts. An interior void of such a room has no side
 * face today, so its holes are left out.
 */
export function slabPieces(room: RoomSceneNode): readonly SolidPiece[] {
  if (room.cut !== undefined) return room.cut.outer
  return [{ outline: room.outerPolygon ?? room.clearPolygon, holes: [] }]
}

function unit(x: number, y: number): Point {
  const length = Math.hypot(x, y)
  return { x: x / length, y: y / length }
}

function dot(a: Point, b: Point): number {
  return a.x * b.x + a.y * b.y
}

function describeFace(face: SideFace): string {
  return `face (${face.start.x}, ${face.start.y}) to (${face.end.x}, ${face.end.y})`
}

function distinctPlanPoints(vertices: readonly THREE.Vector3[]): Point[] {
  const points: Point[] = []
  for (const vertex of vertices) {
    const point = { x: vertex.x, y: 0 - vertex.z }
    if (!points.some((known) => Math.hypot(known.x - point.x, known.y - point.y) < SAME_POINT_MM))
      points.push(point)
  }
  return points
}

function faceOf(vertices: readonly THREE.Vector3[], normals: readonly THREE.Vector3[]): SideFace {
  const [a, b, c] = vertices as [THREE.Vector3, THREE.Vector3, THREE.Vector3]
  const cross = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a))
  const ends = distinctPlanPoints(vertices)
  const heights = vertices.map((vertex) => vertex.y)
  return {
    start: ends[0]!,
    end: ends[ends.length - 1]!,
    winding: unit(cross.x, 0 - cross.z),
    normal: unit(normals[0]!.x, 0 - normals[0]!.z),
    bottom: Math.min(...heights),
    top: Math.max(...heights),
  }
}

function sideVertices(mesh: THREE.Mesh, read: typeof readPositions): THREE.Vector3[] {
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
  const geometry = mesh.geometry as THREE.BufferGeometry
  const side = materialGroups(geometry).find(
    (section) => materials[section.materialIndex]?.name === 'exteriorFace',
  )
  if (side === undefined) return []
  return read(geometry)
    .slice(side.start, side.start + side.count)
    .map((vertex) => new THREE.Vector3(vertex.x, vertex.y, vertex.z))
}

/** The side faces of the room's floor slab, one per six vertices of its `exteriorFace` section. */
export function slabSideFaces(room: RoomSceneNode): SideFace[] {
  const group = buildRoomShell(room, new NeutralMaterialProvider())
  return floorMeshesOf(group).flatMap((mesh) => {
    const vertices = sideVertices(mesh, readPositions)
    const normals = sideVertices(mesh, readNormals)
    return Array.from({ length: Math.floor(vertices.length / VERTICES_PER_SIDE_FACE) }, (_, i) => {
      const from = i * VERTICES_PER_SIDE_FACE
      const to = from + VERTICES_PER_SIDE_FACE
      return faceOf(vertices.slice(from, to), normals.slice(from, to))
    })
  })
}

/** The height of the slab prism, from the bounding box of its meshes. */
export function slabThickness(room: RoomSceneNode): number {
  const group = buildRoomShell(room, new NeutralMaterialProvider())
  const box = new THREE.Box3()
  for (const mesh of floorMeshesOf(group)) box.expandByObject(mesh)
  return box.max.y - box.min.y
}

function ringsOf(pieces: readonly SolidPiece[]): (readonly Point[])[] {
  return pieces.flatMap((piece) => [piece.outline, ...piece.holes])
}

function isSolid(pieces: readonly SolidPiece[], point: Point): boolean {
  return pieces.some(
    (piece) =>
      pointInPolygon(point, [...piece.outline]) &&
      !piece.holes.some((hole) => pointInPolygon(point, [...hole])),
  )
}

interface RingEdge {
  readonly start: Point
  readonly direction: Point
  readonly length: number
  /** The unit direction from the edge toward the void next to it. */
  readonly out: Point
}

function edgesOf(pieces: readonly SolidPiece[]): RingEdge[] {
  return ringsOf(pieces).flatMap((ring) =>
    ring.map((start, index) => {
      const end = ring[(index + 1) % ring.length]!
      const direction = unit(end.x - start.x, end.y - start.y)
      const left = { x: 0 - direction.y, y: direction.x }
      const middle = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 }
      const leftIsSolid = isSolid(pieces, {
        x: middle.x + left.x * SOLID_SIDE_PROBE_MM,
        y: middle.y + left.y * SOLID_SIDE_PROBE_MM,
      })
      const out = leftIsSolid ? { x: 0 - left.x, y: 0 - left.y } : left
      return { start, direction, length: Math.hypot(end.x - start.x, end.y - start.y), out }
    }),
  )
}

/** The total length of every outline and hole ring of the slab footprint. */
export function ringLength(room: RoomSceneNode): number {
  return edgesOf(slabPieces(room)).reduce((total, edge) => total + edge.length, 0)
}

/**
 * The tolerance on a sum of edge lengths when a corner may move each of its two edges by
 * the inset: the side faces keep each edge's length without a miter, and a miter moves it by
 * at most the inset at each end for the right-angle corners of a room.
 */
export function ringLengthTolerance(room: RoomSceneNode): number {
  return ringsOf(slabPieces(room)).reduce(
    (total, ring) => total + ring.length * EDGES_PER_CORNER * SIDE_FACE_INSET_MM,
    0,
  )
}

/** The area of every side face. */
export function sideFaceArea(room: RoomSceneNode): number {
  return slabSideFaces(room).reduce(
    (total, face) =>
      total +
      Math.hypot(face.end.x - face.start.x, face.end.y - face.start.y) * (face.top - face.bottom),
    0,
  )
}

function matchesEdge(face: SideFace, edge: RingEdge): boolean {
  const offset = (point: Point): number =>
    (point.x - edge.start.x) * edge.out.x + (point.y - edge.start.y) * edge.out.y
  const along = (point: Point): number =>
    (point.x - edge.start.x) * edge.direction.x + (point.y - edge.start.y) * edge.direction.y
  const runs = [along(face.start), along(face.end)].sort((a, b) => a - b)
  return (
    dot(face.normal, edge.out) > SAME_DIRECTION &&
    [face.start, face.end].every(
      (end) => Math.abs(offset(end) + SIDE_FACE_INSET_MM) < PLANE_TOLERANCE_MM,
    ) &&
    Math.abs(runs[0]!) < ALONG_EDGE_TOLERANCE_MM &&
    Math.abs(runs[1]! - edge.length) < ALONG_EDGE_TOLERANCE_MM
  )
}

/** Every ring edge that has not exactly one side face inset along it, and every face that has no edge. */
export function sideFaceMismatches(room: RoomSceneNode): string[] {
  const edges = edgesOf(slabPieces(room))
  const faces = slabSideFaces(room)
  const unmatchedEdges = edges
    .filter((edge) => faces.filter((face) => matchesEdge(face, edge)).length !== 1)
    .map((edge) => `edge from (${edge.start.x}, ${edge.start.y}) has no single side face`)
  const strayFaces = faces
    .filter((face) => !edges.some((edge) => matchesEdge(face, edge)))
    .map(describeFace)
  return [...unmatchedEdges, ...strayFaces]
}

/**
 * Every face that does not point out of the solid. A point just behind the face lies in the
 * slab, a point past the boundary edge lies outside it, and the winding agrees with the normals.
 */
export function inwardFacingSideFaces(room: RoomSceneNode): string[] {
  const pieces = slabPieces(room)
  return slabSideFaces(room)
    .filter((face) => {
      const middle = { x: (face.start.x + face.end.x) / 2, y: (face.start.y + face.end.y) / 2 }
      const along = (distance: number): Point => ({
        x: middle.x + face.winding.x * distance,
        y: middle.y + face.winding.y * distance,
      })
      return (
        !isSolid(pieces, along(0 - BEHIND_FACE_MM)) ||
        isSolid(pieces, along(BEYOND_BOUNDARY_MM)) ||
        dot(face.winding, face.normal) < SAME_DIRECTION
      )
    })
    .map(describeFace)
}

function runAlong(face: SideFace, reference: SideFace): [number, number] {
  const direction = unit(reference.end.x - reference.start.x, reference.end.y - reference.start.y)
  const along = (point: Point): number =>
    (point.x - reference.start.x) * direction.x + (point.y - reference.start.y) * direction.y
  const [low, high] = [along(face.start), along(face.end)].sort((p, q) => p - q)
  return [low!, high!]
}

function distanceToLineOf(face: SideFace, point: Point): number {
  const direction = unit(face.end.x - face.start.x, face.end.y - face.start.y)
  return Math.abs(
    (point.x - face.start.x) * (0 - direction.y) + (point.y - face.start.y) * direction.x,
  )
}

function coincidesFacing(a: SideFace, b: SideFace): boolean {
  const [aLow, aHigh] = runAlong(a, a)
  const [bLow, bHigh] = runAlong(b, a)
  return (
    dot(a.winding, b.winding) < 0 - SAME_DIRECTION &&
    distanceToLineOf(a, b.start) < ZERO_DISTANCE_MM &&
    distanceToLineOf(a, b.end) < ZERO_DISTANCE_MM &&
    Math.min(aHigh, bHigh) - Math.max(aLow, bLow) > MIN_SHARED_RUN_MM
  )
}

/** Every pair of side faces that face each other in one plane, closer than half the inset. */
export function coincidentFacingSideFaces(room: RoomSceneNode): string[] {
  const faces = slabSideFaces(room)
  return faces.flatMap((a, index) =>
    faces
      .slice(index + 1)
      .filter((b) => coincidesFacing(a, b))
      .map((b) => `${describeFace(a)} and ${describeFace(b)}`),
  )
}

const CORNER_JOIN_MM = 0.5

/** Every end of a side face that no other side face reaches within a corner's reach. */
export function openSideFaceCorners(room: RoomSceneNode): string[] {
  const faces = slabSideFaces(room)
  return faces.flatMap((face, index) =>
    [face.start, face.end]
      .filter(
        (end) =>
          !faces.some(
            (other, otherIndex) =>
              otherIndex !== index &&
              [other.start, other.end].some(
                (point) => Math.hypot(point.x - end.x, point.y - end.y) < CORNER_JOIN_MM,
              ),
          ),
      )
      .map((end) => `${describeFace(face)} is open at (${end.x}, ${end.y})`),
  )
}

/** The side faces whose middle lies within a millimeter of the square around `center`, `half` out each way. */
export function sideFacesAround(
  room: RoomSceneNode,
  box: { readonly center: Point; readonly half: number },
): SideFace[] {
  const reach = box.half + MIN_SHARED_RUN_MM
  return slabSideFaces(room).filter((face) => {
    const middle = { x: (face.start.x + face.end.x) / 2, y: (face.start.y + face.end.y) / 2 }
    return Math.abs(middle.x - box.center.x) < reach && Math.abs(middle.y - box.center.y) < reach
  })
}

/** Whether the face points toward `target`: the way it leans from the face middle to it. */
export function facesToward(face: SideFace, target: Point): boolean {
  const middle = { x: (face.start.x + face.end.x) / 2, y: (face.start.y + face.end.y) / 2 }
  return dot(face.winding, { x: target.x - middle.x, y: target.y - middle.y }) > 0
}
