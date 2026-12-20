import fc from 'fast-check'
import { pointInPolygon } from '../geometry/polygon'
import { dot, subtract } from '../geometry/vector'
import type { Roof } from '../model/roof'
import type { Point, Project } from '../model/types'
import { sampleFloor, UPPER_FLOOR_ELEVATION_MM } from './joined-roof-samples-test-support'
import type { PlacedRoofBody } from './placed-roof-bodies'
import {
  deckRoofArbitrary,
  roofArbitrary,
  twoPlaneRoofArbitrary,
} from './roof-arbitraries-test-support'
import {
  type RoofBodyPlane,
  eavePlanes,
  lowestEavePlaneHeightAt,
  roofBodyPlanes,
  roofFootprint,
} from './roof-body'
import { acceptedRoof } from './roof-rules'
import { soffitHeight } from './soffit-height'

const MIN_BODIES = 2
const MAX_BODIES = 3
/** How far the center of a later body may lie from the center of the first, in each axis. */
const MAX_CENTER_SPREAD_MM = 1500
const POINTS_PER_FACE = 50

/** The parts of the solid of one body that section 6.2 names, found once for each body. */
interface SolidParts {
  plateOutline: Point[]
  footprint: Point[]
  /** The planes of the roof surface: the lower ones and those above a break. */
  surfacePlanes: RoofBodyPlane[]
  /** The lower planes alone, whose origin lines are the plate lines that bound the overhang band. */
  eavePlanes: RoofBodyPlane[]
  soffit: number
}

const solidPartsOf = new WeakMap<PlacedRoofBody, SolidParts>()

function partsOf(placed: PlacedRoofBody): SolidParts {
  const known = solidPartsOf.get(placed)
  if (known !== undefined) return known
  const { body } = placed
  const parts = {
    plateOutline: body.roof.outline.map(({ start }) => start),
    footprint: roofFootprint(body.roof),
    surfacePlanes: roofBodyPlanes(body.roof),
    eavePlanes: eavePlanes(body.roof),
    soffit: placed.elevation + soffitHeight(body),
  }
  solidPartsOf.set(placed, parts)
  return parts
}

/**
 * Whether the point, at the given world height, lies in the solid of the body (section 6.2):
 * inside its plate outline, everything at or below its roof surface; in the overhang band of
 * an eave edge, between the level soffit and the roof surface; under a rake overhang, nothing.
 * The roof surface is the lowest of the planes of the body, those above a break included.
 */
export function insideSolid(point: Point, height: number, placed: PlacedRoofBody): boolean {
  const parts = partsOf(placed)
  const { plateOutline, footprint, soffit } = parts
  const surface =
    placed.elevation + lowestEavePlaneHeightAt(placed.body, parts.surfacePlanes, point)
  if (height > surface) return false
  if (pointInPolygon(point, plateOutline)) return true
  if (height < soffit || !pointInPolygon(point, footprint)) return false
  return parts.eavePlanes.some((plane) => dot(subtract(point, plane.origin), plane.inward) < 0)
}

function vertexCenter(roof: Roof): Point {
  const { length } = roof.outline
  return {
    x: roof.outline.reduce((sum, { start }) => sum + start.x, 0) / length,
    y: roof.outline.reduce((sum, { start }) => sum + start.y, 0) / length,
  }
}

function roofCenteredAt(roof: Roof, center: Point, id: string): Roof {
  const from = vertexCenter(roof)
  return {
    ...roof,
    id,
    outline: roof.outline.map((edge) => ({
      ...edge,
      start: { x: edge.start.x - from.x + center.x, y: edge.start.y - from.y + center.y },
    })),
  }
}

interface BodyChoice {
  roof: Roof
  centerOffset: Point
  onUpperFloor: boolean
}

/** The first body stays where it is; each later body is centered near the first one's center. */
function projectOf(choices: readonly BodyChoice[]): Pick<Project, 'floors'> {
  const [first] = choices
  const anchor = first === undefined ? { x: 0, y: 0 } : vertexCenter(first.roof)
  const roofs = choices.map(({ roof, centerOffset, onUpperFloor }, index) => ({
    roof: roofCenteredAt(
      roof,
      index === 0 ? anchor : { x: anchor.x + centerOffset.x, y: anchor.y + centerOffset.y },
      `roof-${index}`,
    ),
    onUpperFloor,
  }))
  const upper = roofs.filter(({ onUpperFloor }) => onUpperFloor).map(({ roof }) => roof)
  const ground = roofs.filter(({ onUpperFloor }) => !onUpperFloor).map(({ roof }) => roof)
  return {
    floors: [
      sampleFloor('floor-ground', 0, { roofs: ground }),
      sampleFloor('floor-upper', UPPER_FLOOR_ELEVATION_MM, { roofs: upper }),
    ],
  }
}

const acceptedRoofArbitrary = roofArbitrary.filter((roof) => acceptedRoof(roof) !== undefined)

const centerOffsetArbitrary: fc.Arbitrary<Point> = fc.record({
  x: fc.integer({ min: -MAX_CENTER_SPREAD_MM, max: MAX_CENTER_SPREAD_MM }),
  y: fc.integer({ min: -MAX_CENTER_SPREAD_MM, max: MAX_CENTER_SPREAD_MM }),
})

/** Two or three of the given roofs, placed as `joinedBodiesArbitrary` says. */
function bodiesNearOneAnother(roofs: fc.Arbitrary<Roof>): fc.Arbitrary<Pick<Project, 'floors'>> {
  return fc
    .array(
      fc.record({
        roof: roofs,
        centerOffset: centerOffsetArbitrary,
        onUpperFloor: fc.boolean(),
      }),
      { minLength: MIN_BODIES, maxLength: MAX_BODIES },
    )
    .map(projectOf)
}

/**
 * Two or three random roofs, centered near one another so their footprints overlap, each on a
 * floor at elevation 0 or 3000.
 */
export const joinedBodiesArbitrary = bodiesNearOneAnother(acceptedRoofArbitrary)

/** Bodies like `joinedBodiesArbitrary`, where about three of four roofs have a break or a deck. */
export const joinedTwoPlaneBodiesArbitrary = bodiesNearOneAnother(
  fc.oneof(
    { weight: 1, arbitrary: acceptedRoofArbitrary },
    { weight: 2, arbitrary: twoPlaneRoofArbitrary },
    { weight: 1, arbitrary: deckRoofArbitrary },
  ),
)

const unitArbitrary = fc.double({ min: 0, max: 1, noNaN: true, maxExcluded: true })

/** Three numbers in [0, 1) that place one point in a convex polygon. */
export type PointSample = readonly [number, number, number]

/** Fifty point samples, one set for every face. */
export const pointSamplesArbitrary: fc.Arbitrary<PointSample[]> = fc.array(
  fc.tuple(unitArbitrary, unitArbitrary, unitArbitrary),
  { minLength: POINTS_PER_FACE, maxLength: POINTS_PER_FACE },
)

/** A point in the convex polygon: a triangle of its first corner picked by the sample. */
export function samplePointInConvexPolygon(polygon: readonly Point[], sample: PointSample): Point {
  const [awayFromFirst, towardSecond, pick] = sample
  const first = polygon[0] ?? { x: 0, y: 0 }
  const index = 1 + Math.floor(pick * (polygon.length - 2))
  const second = polygon[index] ?? first
  const third = polygon[index + 1] ?? first
  const reach = Math.sqrt(awayFromFirst)
  return {
    x: (1 - reach) * first.x + reach * ((1 - towardSecond) * second.x + towardSecond * third.x),
    y: (1 - reach) * first.y + reach * ((1 - towardSecond) * second.y + towardSecond * third.y),
  }
}
