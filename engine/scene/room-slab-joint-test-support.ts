import * as THREE from 'three'

import { createWall } from '../../core/model/factories'
import { deriveSceneGraph } from '../../core'
import type { Chimney, PlanEdge, Point, RoomSceneNode, SurfaceRef } from '../../core'
import {
  GROUND,
  WALL_THICKNESS_MM,
  WIDE_ROOM,
  floorWithWalls,
  projectOf,
  rectangleWalls,
  roomAt,
} from '../../core/scene/room-cut-test-support'
import { sceneNode } from '../../core/scene/scene-node-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { readPositions } from '../testing'
import { addEdgeOverlay } from './edge-overlay'
import { buildRoomShell } from './room-builder'
import { meshesDrawing, rangesDrawing } from './room-cut-test-support'
import { shellOf } from './room-slab-band-test-support'

const VERTICES_PER_SIDE_FACE = 6
const VERTICES_PER_LINE = 2
const ON_A_SIDE_MM = 0.5
const ON_A_DRAWN_LINE_MM = 0.05

export const SQUARE_MM = 3000

const SQUARE: Point[] = [
  { x: 0, y: 0 },
  { x: SQUARE_MM, y: 0 },
  { x: SQUARE_MM, y: SQUARE_MM },
  { x: 0, y: SQUARE_MM },
]

/** A square room whose slab outline is the square, each side of it one edge. */
export function squareRoom(): RoomSceneNode {
  return sceneNode<RoomSceneNode>({
    id: 'room:square',
    kind: 'room',
    floorId: GROUND,
    polygon: SQUARE,
    clearPolygon: SQUARE,
    area: SQUARE_MM * SQUARE_MM,
  })
}

/** A stretch of the east side of the square room, from one plan y to another. */
export function eastStretch(fromY: number, toY: number): PlanEdge {
  return { from: { x: SQUARE_MM, y: fromY }, to: { x: SQUARE_MM, y: toY } }
}

const UPPER = 'floor-upper'
const UPPER_ELEVATION_MM = 3000
export const PARTITION_X = 3000

/** The two rooms of an upper story, either side of a partition, over a story of one room. */
export function upperPair(stacks: readonly Chimney[] = []) {
  const origin = { x: 0, y: 0 }
  const partition = createWall(
    { x: PARTITION_X, y: 0 },
    { x: PARTITION_X, y: WIDE_ROOM.depth },
    { id: 'partition', thickness: WALL_THICKNESS_MM },
  )
  const floors = [
    floorWithWalls(GROUND, 0, rectangleWalls(GROUND, origin, WIDE_ROOM)),
    floorWithWalls(UPPER, UPPER_ELEVATION_MM, [
      ...rectangleWalls(UPPER, origin, WIDE_ROOM),
      partition,
    ]),
  ]
  const graph = deriveSceneGraph(projectOf(floors, stacks))
  return {
    west: roomAt(graph, UPPER, { x: 500, y: 500 }),
    east: roomAt(graph, UPPER, { x: 5500, y: 500 }),
  }
}

/** The plan points whose `axis` coordinate is `at`. */
export interface PlanLine {
  readonly axis: 'x' | 'y'
  readonly at: number
}

/** A stretch of a line, from the lower to the higher value of its other coordinate. */
export type Run = [number, number]

/** The stretch of the line that the corners span, if all of them lie on it. */
function runOn(corners: readonly THREE.Vector3[], line: PlanLine, tolerance: number): Run[] {
  const plan = corners.map(({ x, z }) => ({ x, y: 0 - z }))
  const other = line.axis === 'x' ? 'y' : 'x'
  if (!plan.every((point) => Math.abs(point[line.axis] - line.at) < tolerance)) return []
  const along = plan.map((point) => point[other])
  return [[Math.round(Math.min(...along)), Math.round(Math.max(...along))]]
}

/** The runs in order, with runs that touch or overlap joined. */
function joined(runs: readonly Run[]): Run[] {
  const result: Run[] = []
  for (const [low, high] of [...runs].sort((a, b) => a[0] - b[0])) {
    const last = result.at(-1)
    if (last !== undefined && low <= last[1]) last[1] = Math.max(last[1], high)
    else result.push([low, high])
  }
  return result
}

function groupsOf<T>(items: readonly T[], size: number): T[][] {
  return Array.from({ length: Math.floor(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  )
}

function verticesOf(geometry: THREE.BufferGeometry): THREE.Vector3[] {
  return readPositions(geometry).map(({ x, y, z }) => new THREE.Vector3(x, y, z))
}

function sideFacesOf(mesh: THREE.Mesh): THREE.Vector3[][] {
  const vertices = verticesOf(mesh.geometry as THREE.BufferGeometry)
  return rangesDrawing(mesh, 'exteriorFace').flatMap(({ start, count }) =>
    groupsOf(vertices.slice(start, start + count), VERTICES_PER_SIDE_FACE),
  )
}

const isFinishedFloor = ({ userData }: THREE.Mesh): boolean =>
  (userData.surface as SurfaceRef | undefined)?.kind === 'room-floor'

/**
 * The stretches of the line that carry a side face of the slab, parted into the band (any mesh but
 * the finished floor's) and the mesh of the finished floor.
 */
export function sidesAlong(room: RoomSceneNode, line: PlanLine): { band: Run[]; floor: Run[] } {
  const group = buildRoomShell(room, new NeutralMaterialProvider())
  const meshes = meshesDrawing(group, 'exteriorFace')
  const runsOf = (drawn: readonly THREE.Mesh[]) =>
    joined(drawn.flatMap(sideFacesOf).flatMap((face) => runOn(face, line, ON_A_SIDE_MM)))
  return {
    band: runsOf(meshes.filter((mesh) => !isFinishedFloor(mesh))),
    floor: runsOf(meshes.filter(isFinishedFloor)),
  }
}

/** One line segment that the edge overlay draws, its two ends in world space. */
export type DrawnLine = readonly THREE.Vector3[]

/** Every line segment that the edge overlay draws on the shell of the room. */
export function overlayLinesOf(room: RoomSceneNode): DrawnLine[] {
  const group = shellOf(room)
  addEdgeOverlay(group)
  group.updateMatrixWorld(true)
  const lines: DrawnLine[] = []
  group.traverse((object) => {
    if (!(object instanceof THREE.LineSegments)) return
    const vertices = verticesOf(object.geometry as THREE.BufferGeometry)
    vertices.forEach((vertex) => vertex.applyMatrix4(object.matrixWorld))
    lines.push(...groupsOf(vertices, VERTICES_PER_LINE))
  })
  return lines
}

/** Whether both ends of the drawn line are at the height, within the tolerance. */
export function isAtHeight(drawn: DrawnLine, height: number, tolerance = ON_A_DRAWN_LINE_MM) {
  return drawn.every((end) => Math.abs(end.y - height) < tolerance)
}

/** The stretches of the plan line that the overlay draws at the height. */
export function linesAlong(room: RoomSceneNode, line: PlanLine, height: number): Run[] {
  return joined(
    overlayLinesOf(room)
      .filter((drawn) => isAtHeight(drawn, height))
      .flatMap((drawn) => runOn(drawn, line, ON_A_DRAWN_LINE_MM)),
  )
}
