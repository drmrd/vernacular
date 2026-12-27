import { wallsWithFacets } from '../bay/bay-expansion'
import { DEFAULT_WALL_THICKNESS_MM } from '../model/factories'
import type { SurfaceRef } from '../model/paint'
import { outdoorFaceDrawList, storyExteriorRef } from '../paint/outdoor-face-surfaces'
import type { Floor, Point, Wall } from '../model/types'
import type { GableEndWall } from '../roof/gable-end-walls'
import type { StandingGableWall } from '../roof/gable-wall-miter'
import { gableWallParts, type GableWallBodies, type GableWallPart } from '../roof/gable-wall-parts'
import { edgeLineFrameBase, type SurfaceFrame } from './surface-frame'
import { wallsUnderEdge, type WallUnderEdge } from './wall-under-edge'

export type { GableWallCorner, GableWallPart, GableWallSide } from '../roof/gable-wall-parts'

export interface GableWallNode {
  edgeId: string
  from: Point
  to: Point
  /** The shape of the wall across its thickness; the parts tile its ground strip. */
  parts: readonly GableWallPart[]
  thickness: number
  /** Millimeters from the edge line to the wall's center line, positive toward the roof's inside. */
  centerOffset: number
  outside: SurfaceRef
  inside: SurfaceRef
  /** The references that follow the gable's own on the outside, the preferred one first. */
  outsideFallbacks: readonly SurfaceRef[]
  /** The frame of the outside face. */
  frame: SurfaceFrame
  /** The frame of the inside face: the same origin and height, with `uAxis` the other way. */
  insideFrame: SurfaceFrame
}

/**
 * The first axis runs from `leftEnd` to `rightEnd`, as a viewer of the face sees them. The second
 * counts from world height zero, so courses line up across floors.
 */
function gableFrame(leftEnd: Point, rightEnd: Point, floor: Floor): SurfaceFrame {
  return {
    ...edgeLineFrameBase(leftEnd, rightEnd, -floor.elevation),
    vAxis: { x: 0, y: 0, height: 1 },
  }
}

/** An elevation on the strip of the wall under its edge, or on the edge line where there is none. */
interface GableWallOnFloor extends StandingGableWall {
  under: WallUnderEdge | undefined
}

function standOnFloor(wall: GableEndWall, walls: readonly Wall[]): GableWallOnFloor {
  const below = wallsUnderEdge(walls, wall.from, wall.to)
  const under = below?.wall
  const strip = {
    thickness: under?.thickness ?? DEFAULT_WALL_THICKNESS_MM,
    centerOffset: under?.centerOffset ?? 0,
  }
  return { wall, strip, under, endsBelow: below?.ends ?? [] }
}

function gableWallNode(
  { wall, strip, under }: GableWallOnFloor,
  floor: Floor,
  parts: readonly GableWallPart[],
): GableWallNode {
  const { roofId, edgeId } = wall
  return {
    edgeId,
    from: wall.from,
    to: wall.to,
    parts,
    ...strip,
    outside: { kind: 'gable-wall', roofId, edgeId, side: 'outside' },
    inside: { kind: 'gable-wall', roofId, edgeId, side: 'inside' },
    outsideFallbacks:
      under === undefined
        ? [storyExteriorRef(floor.id)]
        : outdoorFaceDrawList(under.wallId, under.exteriorSide, floor.id),
    frame: gableFrame(wall.from, wall.to, floor),
    insideFrame: gableFrame(wall.to, wall.from, floor),
  }
}

export function gableWallNodesOf(
  gableEndWalls: readonly GableEndWall[],
  floor: Floor,
  bodies: GableWallBodies,
): GableWallNode[] {
  const walls = wallsWithFacets(floor)
  const standingWalls = gableEndWalls.map((wall) => standOnFloor(wall, walls))
  return standingWalls.map((standing) =>
    gableWallNode(standing, floor, gableWallParts(standing, standingWalls, bodies)),
  )
}
