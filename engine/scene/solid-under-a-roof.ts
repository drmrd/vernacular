import {
  LENGTH_TOLERANCE_MM,
  WALL_BOUNDARY_MATCH_MM,
  heightPlaneAt,
  planeOf,
  snappedPointBetween,
  wallTopOver,
  type Point,
  type WallCover,
} from '../../core'

import { SLAB_SIDE_FACE_INSET_MM } from './geometry-utils'

const FEWEST_FACE_CORNERS = 3

/** A range of heights above the floor. */
export interface HeightBand {
  readonly bottom: number
  readonly top: number
}

/** A corner of the ground with the heights between which the solid stands there. */
export interface SolidCorner extends HeightBand {
  readonly plan: Point
}

/** A solid with upright sides on a convex, counterclockwise piece of the ground. */
export type Solid = readonly SolidCorner[]

/** A part of a solid under a roof, and whether the roof gives it its top. */
export interface PartUnderRoof {
  readonly solid: Solid
  readonly endsAtRoof: boolean
}

/** The height of the cut over a corner of a solid. */
interface RoofedCorner extends SolidCorner {
  readonly cut: number
}

export function isStanding({ bottom, top }: HeightBand): boolean {
  return top - bottom > WALL_BOUNDARY_MATCH_MM
}

/** The height of the flat bottom or top of a solid, over any point of its ground. */
function levelOf(solid: Solid, level: 'bottom' | 'top'): (point: Point) => number {
  const corners = solid.map((corner) => ({ ...corner.plan, height: corner[level] }))
  const plane = planeOf(corners, corners[0]!)
  return (point) => heightPlaneAt(plane, point)
}

function cornerBetween(from: RoofedCorner, to: RoofedCorner, fraction: number): RoofedCorner {
  const between = (level: 'bottom' | 'top' | 'cut'): number =>
    from[level] + (to[level] - from[level]) * fraction
  return {
    plan: snappedPointBetween(from.plan, to.plan, fraction),
    bottom: between('bottom'),
    top: between('top'),
    cut: between('cut'),
  }
}

/** The part of a ring of corners where a room between two of its surfaces is above zero. */
function partWithRoom(
  corners: readonly RoofedCorner[],
  roomAt: (corner: RoofedCorner) => number,
): RoofedCorner[] {
  if (corners.every((corner) => roomAt(corner) <= LENGTH_TOLERANCE_MM)) return []
  const part = corners.flatMap((corner, index) => {
    const next = corners[(index + 1) % corners.length]!
    const [room, roomAtNext] = [roomAt(corner), roomAt(next)]
    const kept = room >= 0 ? [corner] : []
    if (room * roomAtNext >= 0) return kept
    return [...kept, cornerBetween(corner, next, room / (room - roomAtNext))]
  })
  return part.length < FEWEST_FACE_CORNERS ? [] : part
}

/** What stands under the cut: up to the own top of the solid where it is lower, else up to the cut. */
function partsUnderCut(corners: readonly RoofedCorner[]): PartUnderRoof[] {
  const clear = partWithRoom(corners, ({ cut, top }) => cut - top)
  const reached = partWithRoom(corners, ({ cut, top }) => top - cut)
  const lowered = partWithRoom(reached, ({ cut, bottom }) => cut - bottom)
  return [
    { solid: clear, endsAtRoof: false },
    { solid: lowered.map((corner) => ({ ...corner, top: corner.cut })), endsAtRoof: true },
  ]
}

/**
 * The parts of a solid that stand under the roof (ADR-0297). Each part that the roof lowers ends just
 * below the roofing, like the top of a wall. `flatHeight` is the height of the walls where no roof
 * cuts them; a solid that no cut reaches stays as it is.
 */
export function partsUnderRoof(
  solid: Solid,
  flatHeight: number,
  topCut: WallCover,
): PartUnderRoof[] {
  const ground = solid.map(({ plan }) => plan)
  const roof = wallTopOver(ground, flatHeight, topCut)
  if (roof.flat().every(({ height }) => height === flatHeight)) {
    return [{ solid, endsAtRoof: false }]
  }
  const bottomAt = levelOf(solid, 'bottom')
  const topAt = levelOf(solid, 'top')
  return roof
    .flatMap((part) => {
      const isCut = part.some(({ height }) => height < flatHeight)
      const corners = part.map(({ x, y, height }) => ({
        plan: { x, y },
        bottom: bottomAt({ x, y }),
        top: topAt({ x, y }),
        cut: height - (isCut ? SLAB_SIDE_FACE_INSET_MM : 0),
      }))
      return isCut ? partsUnderCut(corners) : [{ solid: corners, endsAtRoof: false }]
    })
    .filter((part) => part.solid.some(isStanding))
}
