import {
  clipConvexPolygon,
  clipToHalfPlanes,
  reversed,
  type HalfPlane,
} from '../geometry/convex-clip'
import { cornersOf, nextOf } from '../geometry/convex-loop-rules'
import { distance, pointBetween } from '../geometry/point'
import { spanInside } from '../geometry/segment-convex-span'
import {
  LENGTH_TOLERANCE_MM,
  snapPointToDerivedGrid,
  snapToDerivedGrid,
} from '../geometry/tolerance'
import { dot, leftNormal, negate, shift, subtract, unit } from '../geometry/vector'
import type { Point } from '../model/types'
import type { GableEndWall, GableWallPiece } from './gable-end-walls'
import {
  facesOf,
  gableWallMiter,
  type GableWallStrip,
  type StandingGableWall,
} from './gable-wall-miter'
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
  /** The ground past the start of the stretch, and before its end; an end of the wall bounds nothing. */
  stretch: HalfPlane[]
}

/** The rectangle of the strip along one piece, counterclockwise from the outside of its start. */
function groundOfPiece(
  { wall: { from, to }, strip }: StandingGableWall,
  { fromMm, toMm }: Pick<GableWallPiece, 'fromMm' | 'toMm'>,
): Point[] {
  const along = unit(subtract(to, from))
  const inward = leftNormal(from, to)
  const { outside, inside } = facesOf(strip)
  const at = (alongMm: number, acrossMm: number): Point =>
    shift(shift(from, along, alongMm), inward, acrossMm)
  return [at(fromMm, outside), at(toMm, outside), at(toMm, inside), at(fromMm, inside)]
}

/** The ground of each piece; an end that meets another gable wall runs on to the miter between them. */
function groundsOfPieces(
  standing: StandingGableWall,
  walls: readonly StandingGableWall[],
): Point[][] {
  const { pieces } = standing.wall
  const start = gableWallMiter(standing, 'from', walls)
  const end = gableWallMiter(standing, 'to', walls)
  const ownSides = [start, end].flatMap((miter) => (miter === undefined ? [] : [miter.ownSide]))
  return pieces.map(({ fromMm, toMm }, index) => {
    const isFirst = index === 0
    const isLast = index === pieces.length - 1
    const reach = {
      fromMm: isFirst ? Math.min(fromMm, start?.reachMm ?? fromMm) : fromMm,
      toMm: isLast ? Math.max(toMm, end?.reachMm ?? toMm) : toMm,
    }
    return clipToHalfPlanes(groundOfPiece(standing, reach), ownSides)
  })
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
  const boundAt = (fraction: number, inward: Point): HalfPlane => ({
    normal: inward,
    offset: dot(pointBetween(from, to, fraction), inward),
  })
  const isInside = (fraction: number): boolean =>
    fraction * distance(from, to) > LENGTH_TOLERANCE_MM
  return others.flatMap((other) => {
    const span = spanInside(from, to, cornersOf(other.body.roof.outline))
    if (span === undefined || leavesWallTo(placed, other, wall)) return []
    const stretch = [
      ...(isInside(span.from) ? [boundAt(span.from, along)] : []),
      ...(isInside(1 - span.to) ? [boundAt(span.to, negate(along))] : []),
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
 * plate between its faces. Along the wall they end with the outline. `walls` are the gable walls of
 * the roof, because a wall that meets another one at a corner ends on the miter between them.
 */
export function gableWallParts(
  standing: StandingGableWall,
  walls: readonly StandingGableWall[],
  bodies: GableWallBodies,
): GableWallPart[] {
  const { wall, strip } = standing
  const { placed } = bodies
  const under = roofsUnderWall(wall, bodies)
  const heightAt = (plane: HeightPlane, point: Point): number =>
    snapToDerivedGrid(heightPlaneAt(plane, point) - placed.elevation)
  return groundsOfPieces(standing, walls).flatMap((ground) =>
    groundsUnderRoof(ground, placed, under).map(({ region, top, bottom }) => ({
      corners: region.map((point) => ({
        point: snapPointToDerivedGrid(point),
        bottom: heightAt(bottom, point),
        top: heightAt(top, point),
      })),
      sides: sidesOf(region, wall, strip),
    })),
  )
}
