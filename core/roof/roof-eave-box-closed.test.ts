import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { distance } from '../geometry/point'
import { pointInPolygon } from '../geometry/polygon'
import { distanceToSegment } from '../geometry/segment'
import type { Point } from '../model/types'
import { leftNormal } from '../geometry/vector'
import type { Roof } from '../model/roof'
import { roofArbitrary, SLOW_PROPERTY_TIMEOUT_MS } from './roof-arbitraries-test-support'
import { eavePlanes, lowestEavePlaneHeightAt, roofBody, type RoofBody } from './roof-body'
import { roofEaves, type RoofEaveEnd, type RoofEaves, type RoofSoffit } from './roof-eaves'
import { soffitHeight } from './soffit-height'

const FLOOR = { defaultCeilingHeight: 2438 }
const MAX_EDGES = 7
const RUNS = 300
const SEED = 20261224
const ON_LINE_MM = 0.05
const HEIGHT_SLACK_MM = 0.1
/** Under the narrowest soffit that a whole-number overhang gives. */
const NUDGE_MM = 0.2
/** A shorter stretch of a soffit side is left to the clipping tolerance. */
const MIN_PIECE_MM = 1

interface Box {
  body: RoofBody
  eaves: RoofEaves
}

interface Side {
  soffit: RoofSoffit
  from: Point
  to: Point
}

/** The two plan points that an upright face stands on. */
function footOf({ corners }: RoofEaveEnd): [Point, Point] {
  const [first] = corners
  const farthest = corners.reduce((far, corner) =>
    distance(first, corner) > distance(first, far) ? corner : far,
  )
  return [first, farthest]
}

function edgeLineOf(roof: Roof, edgeId: string): [Point, Point] {
  const at = roof.outline.findIndex((edge) => edge.id === edgeId)
  return [roof.outline[at]!.start, roof.outline[(at + 1) % roof.outline.length]!.start]
}

/** What closes the soffit side at `point`. One thing should: a closed box has no gap and no double. */
function closersAt({ body, eaves }: Box, { soffit, from, to }: Side, point: Point): string[] {
  const isOn = ([start, end]: [Point, Point]): boolean =>
    distanceToSegment(point, start, end) <= ON_LINE_MM
  const normal = leftNormal(from, to)
  const beyond = { x: point.x - normal.x * NUDGE_MM, y: point.y - normal.y * NUDGE_MM }
  const fascias = eaves.fascias.filter(
    (fascia) => fascia.edgeId === soffit.edgeId && isOn([fascia.from, fascia.to]),
  )
  const neighbors = eaves.soffits.filter(
    (other) => other.edgeId !== soffit.edgeId && pointInPolygon(beyond, other.corners),
  )
  const faces = eaves.eaveEnds.filter((end) => end.edgeId === soffit.edgeId && isOn(footOf(end)))
  return [
    ...fascias.map(() => 'fascia'),
    ...(isOn(edgeLineOf(body.roof, soffit.edgeId)) ? ['wall'] : []),
    ...neighbors.map(() => 'the next soffit'),
    ...faces.map((end) => end.kind),
  ]
}

/** The middle of each stretch of the side between the places where what closes it can change. */
function stretchMiddles({ body, eaves }: Box, { soffit, from, to }: Side): Point[] {
  const length = distance(from, to)
  const breaks = [
    ...eaves.eaveEnds.flatMap(footOf),
    ...eaves.soffits.flatMap((other) => other.corners),
    ...edgeLineOf(body.roof, soffit.edgeId),
  ]
    .filter((point) => distanceToSegment(point, from, to) <= ON_LINE_MM)
    .map((point) => distance(from, point))
  const stops = [0, ...breaks, length].sort((a, b) => a - b)
  const at = (along: number): Point => ({
    x: from.x + ((to.x - from.x) * along) / length,
    y: from.y + ((to.y - from.y) * along) / length,
  })
  return stops
    .slice(1)
    .flatMap((stop, index) =>
      stop - stops[index]! < MIN_PIECE_MM ? [] : [at((stop + stops[index]!) / 2)],
    )
}

const written = ({ x, y }: Point): string => `(${x.toFixed(2)}, ${y.toFixed(2)})`

function sidesNotClosedOnce(box: Box): string[] {
  const sides = box.eaves.soffits.flatMap((soffit) =>
    soffit.corners.map((from, index) => ({
      soffit,
      from,
      to: soffit.corners[(index + 1) % soffit.corners.length]!,
    })),
  )
  return sides.flatMap((side) =>
    stretchMiddles(box, side).flatMap((point) => {
      const closers = closersAt(box, side, point)
      const isOnce = closers.length === 1
      const where = `${side.soffit.edgeId} at ${written(point)}`
      return isOnce ? [] : [`${where} is closed by [${closers.join(', ')}]`]
    }),
  )
}

/** Whether the face, counterclockwise seen from outside, turns its back on the soffit of its eave. */
function facesAway({ eaves }: Box, end: RoofEaveEnd): boolean {
  const [from, to] = footOf(end)
  const [first, second, third] = end.corners
  const u = [second.x - first.x, second.y - first.y, second.height - first.height] as const
  const v = [third.x - first.x, third.y - first.y, third.height - first.height] as const
  const out = { x: u[1] * v[2] - u[2] * v[1], y: u[2] * v[0] - u[0] * v[2] }
  const size = Math.hypot(out.x, out.y)
  const soffit = eaves.soffits.find((candidate) => candidate.edgeId === end.edgeId)
  const isSoffitAt = (way: number): boolean =>
    pointInPolygon(
      {
        x: (from.x + to.x) / 2 + (way * NUDGE_MM * out.x) / size,
        y: (from.y + to.y) / 2 + (way * NUDGE_MM * out.y) / size,
      },
      soffit?.corners ?? [],
    )
  return isSoffitAt(-1) && !isSoffitAt(1)
}

/** Two corners at the soffit and two at the roof surface, over a foot with some length. */
function isUprightToTheRoof({ body }: Box, end: RoofEaveEnd): boolean {
  const planes = eavePlanes(body.roof)
  const [from, to] = footOf(end)
  const isAt = (height: number, wanted: number): boolean =>
    Math.abs(height - wanted) <= HEIGHT_SLACK_MM
  const onSoffit = end.corners.filter((corner) => isAt(corner.height, soffitHeight(body)))
  const onRoof = end.corners.filter((corner) =>
    isAt(corner.height, lowestEavePlaneHeightAt(body, planes, corner)),
  )
  const isOnFoot = end.corners.every((corner) => distanceToSegment(corner, from, to) <= ON_LINE_MM)
  return distance(from, to) > ON_LINE_MM && isOnFoot && onSoffit.length === 2 && onRoof.length === 2
}

/** A return runs along the plate line of its eave, and an end crosses the overhang. */
function isNamedForItsLine({ body }: Box, end: RoofEaveEnd): boolean {
  const [start, finish] = edgeLineOf(body.roof, end.edgeId)
  const normal = leftNormal(start, finish)
  const isAlongPlate = footOf(end).every(
    ({ x, y }) => Math.abs((x - start.x) * normal.x + (y - start.y) * normal.y) <= ON_LINE_MM,
  )
  return end.kind === (isAlongPlate ? 'return' : 'end')
}

const roofs = roofArbitrary.filter((roof) => roof.outline.length <= MAX_EDGES)

describe('the eave box of any convex roof', () => {
  it(
    'closes each side of each soffit exactly once, by a fascia, the wall, a neighbor, or a face',
    () => {
      fc.assert(
        fc.property(roofs, (roof) => {
          const body = roofBody(roof, FLOOR)
          expect(sidesNotClosedOnce({ body, eaves: roofEaves(body) })).toEqual([])
        }),
        { numRuns: RUNS, seed: SEED },
      )
    },
    SLOW_PROPERTY_TIMEOUT_MS,
  )

  it(
    'stands each end and return upright from soffit to roof, facing out and named for its line',
    () => {
      fc.assert(
        fc.property(roofs, (roof) => {
          const body = roofBody(roof, FLOOR)
          const box = { body, eaves: roofEaves(body) }
          const wrong = box.eaves.eaveEnds.filter(
            (end) =>
              !isUprightToTheRoof(box, end) || !facesAway(box, end) || !isNamedForItsLine(box, end),
          )
          expect(wrong).toEqual([])
        }),
        { numRuns: RUNS, seed: SEED },
      )
    },
    SLOW_PROPERTY_TIMEOUT_MS,
  )
})
