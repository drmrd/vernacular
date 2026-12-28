import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, subtract } from '../geometry/vector'
import { projectOntoPath, tangentAlong, type WallPath } from '../geometry/wall-path'
import type { Point } from '../model/types'
import type { FloorPlanGeometry, NetworkEdge } from '../topology/floor-plan-geometry'
import { edgesByWallId } from '../topology/wall-face-records'
import type { WallFootprint } from '../topology/wall-footprint'
import type { OutdoorFace } from './outdoor-faces'

/** A stretch along a wall from its start, in millimeters. */
export interface AlongRange {
  fromMm: number
  toMm: number
}

/** The distance of a point along the line of the wall. Past an end of the wall it is not clamped. */
function alongLine(path: WallPath, point: Point): number {
  return dot(subtract(point, path.start), tangentAlong(path, 0))
}

function edgeLiesIn(range: AlongRange, path: WallPath, edge: NetworkEdge): boolean {
  const middleMm =
    (projectOntoPath(path, edge.path.start).along + projectOntoPath(path, edge.path.end).along) / 2
  return range.fromMm <= middleMm && middleMm <= range.toMm
}

/**
 * The stretches of the wall faces that a person sees, up to the mitered corners of the walls. A
 * face is split where another wall meets it. A face across an open stretch has no wall edge, so it
 * keeps its own ends. A face inside another wall shows nothing.
 */
export function visibleStretches<Face extends OutdoorFace>(
  { network }: FloorPlanGeometry,
  faces: readonly Face[],
): Face[] {
  const edgesOfWall = edgesByWallId(network.edges)
  // An edge runs in the direction of its wall, so the left of the edge is the left of the wall.
  const visibleRange = (path: WallPath, side: Face['side'], edge: NetworkEdge): AlongRange => {
    const corners = network.footprints[edge.index] as WallFootprint
    const [from, to] =
      side === 'left' ? [corners.aPlus, corners.bPlus] : [corners.aMinus, corners.bMinus]
    return { fromMm: alongLine(path, from), toMm: alongLine(path, to) }
  }
  return network.walls.flatMap(({ id, path }) =>
    faces
      .filter((face) => face.wallId === id)
      .flatMap((face) => {
        const edges = (edgesOfWall.get(id) ?? []).filter((edge) => edgeLiesIn(face, path, edge))
        const ranges =
          edges.length === 0 ? [face] : edges.map((edge) => visibleRange(path, face.side, edge))
        return ranges
          .filter(({ fromMm, toMm }) => toMm - fromMm > LENGTH_TOLERANCE_MM)
          .map(({ fromMm, toMm }) => ({ ...face, fromMm, toMm }))
      }),
  )
}
