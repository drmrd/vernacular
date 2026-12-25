import {
  clipConvexPolygon,
  clipToHalfPlanes,
  reversed,
  type HalfPlane,
} from '../geometry/convex-clip'
import { cornersOf, nextOf } from '../geometry/convex-loop-rules'
import { pointBetween } from '../geometry/point'
import { spanInside } from '../geometry/segment-convex-span'
import {
  LENGTH_TOLERANCE_MM,
  snapPointToDerivedGrid,
  snapToDerivedGrid,
} from '../geometry/tolerance'
import { dot, leftNormal, negate, shift, subtract, unit } from '../geometry/vector'
import type { Point } from '../model/types'
import type { GableEndWall, GableWallPiece } from './gable-end-walls'
import { leavesWallTo } from './joined-gable-end-walls'
import type { PlacedRoofBody } from './placed-roof-bodies'
import { roofBodyPlanes } from './roof-body'
import { clipBelow, eaveHeightPlane, heightPlaneAt, type HeightPlane } from './roof-hidden-regions'

export interface GableWallCorner {
  point: Point
  /** Millimeters above the host floor. */
  bottom: number
  top: number
}

/** The face of the wall that a side of a part lies on, or `end` for a side between the faces. */
export type GableWallSide = 'outside' | 'inside' | 'end'

/** A part of a gable wall under one roof plane and over one bottom surface. */
export interface GableWallPart {
  /** Convex, counterclockwise from above. */
  corners: readonly GableWallCorner[]
  /** sides[i] is the side from corners[i] to the next corner. */
  sides: readonly GableWallSide[]
}

/** Where a gable wall stands across its edge line. */
export interface GableWallStrip {
  thickness: number
  /** Millimeters from the edge line to the wall's center line, positive toward the roof's inside. */
  centerOffset: number
}

/** The roof body that a gable wall belongs to, and the bodies near it. */
export interface GableWallBodies {
  placed: PlacedRoofBody
  others: readonly PlacedRoofBody[]
}

/** Convex ground of a wall between two world planes. */
interface WallGround {
  region: Point[]
  top: HeightPlane
  bottom: HeightPlane
}

/** The roof of another body under the wall, and the stretch of the wall that its outline holds. */
interface RoofUnderWall {
  planes: HeightPlane[]
  /** The wall's ground past the start of the stretch, and before its end. */
  stretch: HalfPlane[]
}

/** The distances of the two faces from the edge line, positive toward the roof's inside. */
function facesOf({ thickness, centerOffset }: GableWallStrip): { outside: number; inside: number } {
  return { outside: centerOffset - thickness / 2, inside: centerOffset + thickness / 2 }
}

/** The rectangle of the strip along one piece, counterclockwise from the outside of its start. */
function groundOfPiece(
  { from, to }: GableEndWall,
  strip: GableWallStrip,
  { fromMm, toMm }: GableWallPiece,
): Point[] {
  const along = unit(subtract(to, from))
  const inward = leftNormal(from, to)
  const { outside, inside } = facesOf(strip)
  const at = (alongMm: number, acrossMm: number): Point =>
    shift(shift(from, along, alongMm), inward, acrossMm)
  return [at(fromMm, outside), at(toMm, outside), at(toMm, inside), at(fromMm, inside)]
}

function worldPlanes(placed: PlacedRoofBody): HeightPlane[] {
  return roofBodyPlanes(placed.body.roof).map((plane) => eaveHeightPlane(placed, plane))
}

/** The region under each plane that is the lowest there; the first of two equal planes takes it. */
function regionsByLowest(
  region: Point[],
  planes: readonly HeightPlane[],
): { region: Point[]; plane: HeightPlane }[] {
  return planes.map((plane, index) => ({
    plane,
    region: planes.reduce(
      (remaining, ceiling, ceilingIndex) =>
        clipBelow(remaining, { surface: plane, ceiling, sharedIsBelow: index <= ceilingIndex }),
      region,
    ),
  }))
}

/** The ground cut where the surface of another body, its lowest plane, rises above the bottom. */
function raisedToSurface(ground: WallGround, planes: readonly HeightPlane[]): WallGround[] {
  const { bottom } = ground
  const kept: WallGround[] = []
  let raised = ground.region
  for (const plane of planes) {
    const region = clipBelow(raised, { surface: plane, ceiling: bottom, sharedIsBelow: true })
    kept.push({ ...ground, region })
    raised = clipBelow(raised, { surface: bottom, ceiling: plane, sharedIsBelow: false })
  }
  const onSurface = regionsByLowest(raised, planes).map(({ region, plane }) => ({
    ...ground,
    region,
    bottom: plane,
  }))
  return [...kept, ...onSurface]
}

function risesAbove(
  region: readonly Point[],
  { upper, lower }: { upper: HeightPlane; lower: HeightPlane },
): boolean {
  return region.some(
    (point) => heightPlaneAt(upper, point) - heightPlaneAt(lower, point) > LENGTH_TOLERANCE_MM,
  )
}

/** The ground raised to the roof along its stretch only, or left whole where the roof stays below it. */
function raisedAlongStretch(ground: WallGround, { planes, stretch }: RoofUnderWall): WallGround[] {
  const region = clipToHalfPlanes(ground.region, stretch)
  const raised = raisedToSurface({ ...ground, region }, planes)
  if (!raised.some((part) => risesAbove(part.region, { upper: part.bottom, lower: ground.bottom })))
    return [ground]
  const beyond = stretch.map((side) => ({
    ...ground,
    region: clipConvexPolygon(ground.region, reversed(side)),
  }))
  return [...beyond, ...raised]
}

function cutToRoof({ region, top, bottom }: WallGround): WallGround {
  return {
    region: clipBelow(region, { surface: bottom, ceiling: top, sharedIsBelow: true }),
    top,
    bottom,
  }
}

/** The roofs that can form the bottom of the wall: those whose outline holds a stretch of it. */
function roofsUnderWall(wall: GableEndWall, { placed, others }: GableWallBodies): RoofUnderWall[] {
  const { from, to } = wall
  const along = unit(subtract(to, from))
  const back = negate(along)
  return others.flatMap((other) => {
    const span = spanInside(from, to, cornersOf(other.body.roof.outline))
    if (span === undefined || leavesWallTo(placed, other, wall)) return []
    const stretch = [
      { normal: along, offset: dot(pointBetween(from, to, span.from), along) },
      { normal: back, offset: dot(pointBetween(from, to, span.to), back) },
    ]
    return [{ planes: worldPlanes(other), stretch }]
  })
}

function groundsUnderRoof(
  strip: Point[],
  placed: PlacedRoofBody,
  under: readonly RoofUnderWall[],
): WallGround[] {
  const plate = { base: placed.elevation + placed.body.plateHeight, gradient: { x: 0, y: 0 } }
  const onPlate = regionsByLowest(strip, worldPlanes(placed)).map(
    ({ region, plane }): WallGround => ({ region, top: plane, bottom: plate }),
  )
  return under
    .reduce(
      (grounds, roof) => grounds.flatMap((ground) => raisedAlongStretch(ground, roof)),
      onPlate,
    )
    .map(cutToRoof)
    .filter(({ region, top, bottom }) => risesAbove(region, { upper: top, lower: bottom }))
}

function sidesOf(
  region: readonly Point[],
  { from, to }: GableEndWall,
  strip: GableWallStrip,
): GableWallSide[] {
  const inward = leftNormal(from, to)
  const { outside, inside } = facesOf(strip)
  return region.map((corner, index) => {
    const liesAt = (acrossMm: number): boolean =>
      [corner, nextOf(region, index, corner)].every(
        (point) => Math.abs(dot(subtract(point, from), inward) - acrossMm) <= LENGTH_TOLERANCE_MM,
      )
    if (liesAt(outside)) return 'outside'
    return liesAt(inside) ? 'inside' : 'end'
  })
}

/**
 * The parts of a gable wall: the ground of each piece of its elevation, divided where another roof
 * plane becomes the lowest one over it or another surface the highest one under it. The planes of
 * a body under the wall run on across the wall past its outline, so the wall never steps down to the
 * plate between its faces. Along the wall they end with the outline.
 */
export function gableWallParts(
  wall: GableEndWall,
  strip: GableWallStrip,
  bodies: GableWallBodies,
): GableWallPart[] {
  const { placed } = bodies
  const under = roofsUnderWall(wall, bodies)
  const heightAt = (plane: HeightPlane, point: Point): number =>
    snapToDerivedGrid(heightPlaneAt(plane, point) - placed.elevation)
  return wall.pieces.flatMap((piece) =>
    groundsUnderRoof(groundOfPiece(wall, strip, piece), placed, under).map(
      ({ region, top, bottom }) => ({
        corners: region.map((point) => ({
          point: snapPointToDerivedGrid(point),
          bottom: heightAt(bottom, point),
          top: heightAt(top, point),
        })),
        sides: sidesOf(region, wall, strip),
      }),
    ),
  )
}
