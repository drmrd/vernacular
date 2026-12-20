import { distance } from '../geometry/point'
import { polygonArea } from '../geometry/polygon'
import { onOneLine, OUTLINE_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, leftNormal, negate, subtract, unit } from '../geometry/vector'
import type { Roof, RoofEdge } from '../model/roof'
import type { Floor, Point, Project } from '../model/types'
import { deriveWallNode } from '../scene/scene-graph'
import { wallHeight } from '../scene/wall-height'
import { isLoopEdge } from '../topology/wall-face-records'
import { wallNetworkFor } from '../topology/wall-network-memo'
import { roofPlateHeight } from './roof-body'
import { acceptedRoof } from './roof-rules'

/** One face of a wall, with the direction from the face into the body of the wall. */
interface WallFace {
  readonly start: Point
  readonly end: Point
  readonly bodyDirection: Point
}

/** A side of the roof outline, with the direction that leaves the outline across it. */
interface Side {
  readonly start: Point
  readonly end: Point
  readonly outward: Point
}

/** The part of a side, in mm from its start, that a wall face runs along. */
interface Stretch {
  readonly from: number
  readonly to: number
}

function idsOfWallsAbove(floor: Floor, plateLineMm: number): Set<string> {
  const heightOf = (wall: Floor['walls'][number]): number =>
    floor.elevation + wallHeight(deriveWallNode(floor, wall))
  return new Set(floor.walls.filter((wall) => heightOf(wall) > plateLineMm).map((wall) => wall.id))
}

/**
 * The floors whose walls can stand beside a roof: the roof's floor, and every floor at the lowest
 * higher elevation with a wall above the plate line. A wall farther up does not reach down to the roof.
 */
function floorsBesideRoof(project: Project, host: Floor, plateLineMm: number): Floor[] {
  const taller = project.floors.filter(
    (floor) => floor.elevation > host.elevation && idsOfWallsAbove(floor, plateLineMm).size > 0,
  )
  const nearestElevation = Math.min(...taller.map((floor) => floor.elevation))
  return [host, ...taller.filter((floor) => floor.elevation === nearestElevation)]
}

function facesOfTallWalls(floor: Floor, plateLineMm: number): WallFace[] {
  const tallWallIds = idsOfWallsAbove(floor, plateLineMm)
  const network = wallNetworkFor(floor.walls)
  return network.edges.flatMap((edge) => {
    const footprint = network.footprints[edge.index]
    const from = network.junctions[edge.from]
    const to = network.junctions[edge.to]
    if (!tallWallIds.has(edge.wallId) || isLoopEdge(edge) || !footprint || !from || !to) return []
    const normal = leftNormal(from, to)
    return [
      { start: footprint.aPlus, end: footprint.bPlus, bodyDirection: negate(normal) },
      { start: footprint.aMinus, end: footprint.bMinus, bodyDirection: normal },
    ]
  })
}

function sidesOf(outline: readonly RoofEdge[]): Side[] {
  const counterClockwise = polygonArea(outline.map((edge) => edge.start)) >= 0
  return outline.map((edge, index) => {
    const start = edge.start
    const end = (outline[(index + 1) % outline.length] as RoofEdge).start
    const normal = leftNormal(start, end)
    return { start, end, outward: counterClockwise ? negate(normal) : normal }
  })
}

/** True when the face lies along the side, within the tolerance, and its wall stands beyond it. */
function runsAlongOutsideOf(face: WallFace, side: Side): boolean {
  return (
    dot(face.bodyDirection, side.outward) > 0 &&
    onOneLine(side.start, side.end, face.start, face.end, OUTLINE_TOLERANCE_MM)
  )
}

function stretchAlong(face: WallFace, side: Side): Stretch {
  const direction = unit(subtract(side.end, side.start))
  const alongStart = dot(subtract(face.start, side.start), direction)
  const alongEnd = dot(subtract(face.end, side.start), direction)
  return { from: Math.min(alongStart, alongEnd), to: Math.max(alongStart, alongEnd) }
}

/** True when the stretches, end to end, run from 0 to the length, with no gap past the tolerance on the way. */
function stretchesRunTheLength(stretches: readonly Stretch[], length: number): boolean {
  const byStart = [...stretches].sort((a, b) => a.from - b.from)
  let reach = 0
  for (const stretch of byStart) {
    if (stretch.from > reach + OUTLINE_TOLERANCE_MM) break
    reach = Math.max(reach, stretch.to)
  }
  return reach >= length - OUTLINE_TOLERANCE_MM
}

function isAgainstWall(side: Side, faces: readonly WallFace[]): boolean {
  const stretches = faces
    .filter((face) => runsAlongOutsideOf(face, side))
    .map((face) => stretchAlong(face, side))
  return stretchesRunTheLength(stretches, distance(side.start, side.end))
}

/** The ids of the roof's edges that run along a wall rising above the roof, in outline order. */
export function sidesAgainstWalls(project: Project, floorId: string, roof: Roof): string[] {
  const host = project.floors.find((floor) => floor.id === floorId)
  if (host === undefined) return []
  const plateLineMm = host.elevation + roofPlateHeight(roof, host)
  const faces = floorsBesideRoof(project, host, plateLineMm).flatMap((floor) =>
    facesOfTallWalls(floor, plateLineMm),
  )
  const sides = sidesOf(roof.outline)
  return roof.outline
    .filter((_, index) => isAgainstWall(sides[index] as Side, faces))
    .map((edge) => edge.id)
}

/**
 * The roof with every side along a taller wall set to `abutting`. When a side passes, a clockwise
 * outline comes back counterclockwise. The roof comes back as it was when no side runs along such a
 * wall, or when the roof rules refuse the result, as they do when no eave is left.
 */
export function withSidesAgainstWalls(project: Project, floorId: string, roof: Roof): Roof {
  const sideIds = new Set(sidesAgainstWalls(project, floorId, roof))
  if (sideIds.size === 0) return roof
  const outline = roof.outline.map((edge) =>
    sideIds.has(edge.id) ? { ...edge, kind: 'abutting' as const } : edge,
  )
  return acceptedRoof({ ...roof, outline }) ?? roof
}
