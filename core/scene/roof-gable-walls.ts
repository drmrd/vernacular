import { DEFAULT_WALL_THICKNESS_MM } from '../model/factories'
import type { SurfaceRef } from '../model/paint'
import type { Floor } from '../model/types'
import type { GableEndWall, GableWallPiece } from '../roof/gable-end-walls'
import { dot, subtract, unit } from '../geometry/vector'
import type { SurfaceFrame } from './surface-frame'
import { wallUnderEdge } from './wall-under-edge'

export interface GableWallNode {
  edgeId: string
  from: GableEndWall['from']
  to: GableEndWall['to']
  pieces: readonly GableWallPiece[]
  thickness: number
  /** Millimeters from the edge line to the wall's center line, positive toward the roof's inside. */
  centerOffset: number
  /** The `gable-wall` reference of the outside face. */
  outside: SurfaceRef
  /** The `gable-wall` reference of the inside face. */
  inside: SurfaceRef
  /** The exterior `wall-face` reference of the wall under the edge, when there is one. */
  outsideFallback?: SurfaceRef
  frame: SurfaceFrame
}

/** The second axis is world height, so the origin height is minus the floor elevation. */
function gableFrame(wall: GableEndWall, floor: Floor): SurfaceFrame {
  const along = unit(subtract(wall.to, wall.from))
  const offset = dot(wall.from, along)
  return {
    origin: {
      x: wall.from.x - along.x * offset,
      y: wall.from.y - along.y * offset,
      height: -floor.elevation,
    },
    uAxis: { x: along.x, y: along.y, height: 0 },
    vAxis: { x: 0, y: 0, height: 1 },
  }
}

function gableWallNode(wall: GableEndWall, floor: Floor): GableWallNode {
  const { roofId, edgeId } = wall
  const under = wallUnderEdge(floor.walls, wall.from, wall.to)
  const node: GableWallNode = {
    edgeId,
    from: wall.from,
    to: wall.to,
    pieces: wall.pieces,
    thickness: under?.thickness ?? DEFAULT_WALL_THICKNESS_MM,
    centerOffset: under?.centerOffset ?? 0,
    outside: { kind: 'gable-wall', roofId, edgeId, side: 'outside' },
    inside: { kind: 'gable-wall', roofId, edgeId, side: 'inside' },
    frame: gableFrame(wall, floor),
  }
  if (under !== undefined) {
    node.outsideFallback = { kind: 'wall-face', wallId: under.wallId, side: under.exteriorSide }
  }
  return node
}

export function gableWallNodesOf(
  gableEndWalls: readonly GableEndWall[],
  floor: Floor,
): GableWallNode[] {
  return gableEndWalls.map((wall) => gableWallNode(wall, floor))
}
