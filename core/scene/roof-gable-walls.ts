import { DEFAULT_WALL_THICKNESS_MM } from '../model/factories'
import type { SurfaceRef } from '../model/paint'
import type { Floor, Point } from '../model/types'
import type { GableEndWall, GableWallPiece } from '../roof/gable-end-walls'
import { gableWallParts, type GableWallBodies, type GableWallPart } from '../roof/gable-wall-parts'
import { edgeLineFrameBase, type SurfaceFrame } from './surface-frame'
import { wallUnderEdge } from './wall-under-edge'

export type { GableWallCorner, GableWallPart, GableWallSide } from '../roof/gable-wall-parts'

export interface GableWallNode {
  edgeId: string
  from: Point
  to: Point
  pieces: readonly GableWallPiece[]
  /** The shape of the wall across its thickness; the parts tile its ground strip. */
  parts: readonly GableWallPart[]
  thickness: number
  /** Millimeters from the edge line to the wall's center line, positive toward the roof's inside. */
  centerOffset: number
  outside: SurfaceRef
  inside: SurfaceRef
  /** The exterior `wall-face` reference of the wall under the edge, when there is one. */
  outsideFallback?: SurfaceRef
  frame: SurfaceFrame
}

/** The second axis counts from world height zero, so courses line up across floors. */
function gableFrame(wall: GableEndWall, floor: Floor): SurfaceFrame {
  return {
    ...edgeLineFrameBase(wall.from, wall.to, -floor.elevation),
    vAxis: { x: 0, y: 0, height: 1 },
  }
}

function gableWallNode(wall: GableEndWall, floor: Floor, bodies: GableWallBodies): GableWallNode {
  const { roofId, edgeId } = wall
  const under = wallUnderEdge(floor.walls, wall.from, wall.to)
  const strip = {
    thickness: under?.thickness ?? DEFAULT_WALL_THICKNESS_MM,
    centerOffset: under?.centerOffset ?? 0,
  }
  const node: GableWallNode = {
    edgeId,
    from: wall.from,
    to: wall.to,
    pieces: wall.pieces,
    parts: gableWallParts(wall, strip, bodies),
    ...strip,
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
  bodies: GableWallBodies,
): GableWallNode[] {
  return gableEndWalls.map((wall) => gableWallNode(wall, floor, bodies))
}
