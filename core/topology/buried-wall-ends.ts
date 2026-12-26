import { distance } from '../geometry/point'
import { ringEdges } from '../geometry/ring-edges'
import { pointOnSegment } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { crossProduct, directionAngle, dot, leftNormal, shift, subtract } from '../geometry/vector'
import type { Point } from '../model/types'

import type { JunctionFans } from './junction-fans'
import type { GraphEdge, PlanarGraph } from './wall-graph'

/**
 * A wall piece in a junction fan. `end` is the vertex where the piece meets the fan: the junction
 * itself, or the far end of a buried piece that this one goes on from.
 */
export interface FanMember {
  readonly edgeIndex: number
  readonly end: number
}

export interface FanGraph {
  readonly graph: PlanarGraph
  readonly fans: JunctionFans
}

/** What the search for buried ends reads. */
export interface BuriedEndSearch extends FanGraph {
  /** Half the thickness of the wall on each edge. */
  readonly halves: readonly number[]
  /** How far from a junction the wall on each edge can put a shared corner. */
  readonly reaches: readonly number[]
  /** The closed rings that the pieces at a junction cover between them. */
  readonly bodiesAt: (junction: number, edgeIndexes: readonly number[]) => Point[][]
}

/** A junction with the pieces that end near it, and the farthest that such an end can lie. */
interface EndSite extends BuriedEndSearch {
  readonly junction: number
  readonly reach: number
}

/** At least this many pieces have to remain at a junction to bury an end between them. */
const MIN_STANDING_PIECES = 2

/**
 * Each buried edge with the junction where it is buried (ADR-0320, rule 9): its far end is free, or
 * one wall goes on from there in the same line, and the cap of that end lies inside or on the
 * bodies of the pieces that stand for it at the junction.
 */
export function buriedEdges(search: BuriedEndSearch): Map<number, number> {
  const buriedAt = new Map<number, number>()
  for (const junction of search.fans.keys()) {
    for (const edgeIndex of buriedAtJunction(search, junction)) {
      buriedAt.set(edgeIndex, junction)
    }
  }
  return buriedAt
}

/** The pieces that are buried at one junction. */
function buriedAtJunction(search: BuriedEndSearch, junction: number): number[] {
  const fan = search.fans.get(junction) as readonly number[]
  const siteOf = (edgeIndex: number): EndSite => {
    const others = fan.filter((other) => other !== edgeIndex)
    const reach = Math.max(...others.map((other) => search.reaches[other] as number))
    return { ...search, junction, reach }
  }
  const candidates = fan.filter((edgeIndex) =>
    endsNear(siteOf(edgeIndex), { edgeIndex, end: junction }),
  )
  return candidates.flatMap((candidate) => {
    const site = siteOf(candidate)
    const standing = standingPiecesFor(site, candidate, candidates)
    if (standing.length < MIN_STANDING_PIECES) return []
    return buriedRun(site, candidate, search.bodiesAt(junction, standing))
  })
}

/**
 * The pieces at the junction that can bury `candidate`. A piece that could be buried itself still
 * stands for a shorter or thinner one, so the two halves of a short thick wall can bury an end.
 */
function standingPiecesFor(
  site: EndSite,
  candidate: number,
  candidates: readonly number[],
): number[] {
  const fan = site.fans.get(site.junction) as readonly number[]
  return fan.filter(
    (edgeIndex) => !candidates.includes(edgeIndex) || outranks(site, edgeIndex, candidate),
  )
}

/** Whether a piece at the junction is longer or thicker than `candidate`, so that it can bury it. */
function outranks(site: EndSite, edgeIndex: number, candidate: number): boolean {
  const { vertices } = site.graph
  const lengthOf = (piece: number): number => {
    const far = farEnd(site, { edgeIndex: piece, end: site.junction })
    return distance(vertices[site.junction] as Point, vertices[far] as Point)
  }
  const isThicker = (site.halves[edgeIndex] as number) > (site.halves[candidate] as number)
  return isThicker || lengthOf(edgeIndex) > lengthOf(candidate)
}

/** The buried pieces in line from the junction, up to the first one that comes out of the bodies. */
function buriedRun(site: EndSite, first: number, bodies: readonly Point[][]): number[] {
  const run: number[] = []
  let member: FanMember | null = { edgeIndex: first, end: site.junction }
  while (member !== null && endsNear(site, member) && isCapInside(site, member, bodies)) {
    run.push(member.edgeIndex)
    member = nextInLine(site, member)
  }
  return run
}

/** Whether the far end of a piece lies within reach of the junction and is free or goes on in line. */
function endsNear(site: EndSite, member: FanMember): boolean {
  const { vertices } = site.graph
  const far = farEnd(site, member)
  if (distance(vertices[site.junction] as Point, vertices[far] as Point) > site.reach) return false
  return isFreeEnd(site, far) || nextInLine(site, member) !== null
}

/** Whether both corners and the middle of the cap at the far end of a piece lie in the bodies. */
function isCapInside(site: EndSite, member: FanMember, bodies: readonly Point[][]): boolean {
  const { vertices } = site.graph
  const far = vertices[farEnd(site, member)] as Point
  const across = leftNormal(vertices[member.end] as Point, far)
  const half = site.halves[member.edgeIndex] as number
  return [-half, 0, half]
    .map((offset) => shift(far, across, offset))
    .every((point) => bodies.some((ring) => isInsideOrOn(point, ring)))
}

/**
 * Whether `point` lies on the ring or the ring winds around it. The core ring of a junction can
 * wind twice around a point, which the even-odd rule of `hitNearPolygon` calls outside.
 */
function isInsideOrOn(point: Point, ring: readonly Point[]): boolean {
  const sides = ringEdges(ring)
  if (sides.some(({ from, to }) => pointOnSegment(point, from, to, LENGTH_TOLERANCE_MM)))
    return true
  const winding = sides.reduce((turned, side) => {
    const from = subtract(side.from, point)
    const to = subtract(side.to, point)
    return turned + directionAngle({ x: dot(from, to), y: crossProduct(from, to) })
  }, 0)
  return Math.abs(winding) > Math.PI
}

/**
 * The pieces that stand at a junction, counterclockwise. A buried piece is left out, and a wall that
 * goes on from it takes its place.
 */
export function standingFan(
  fanGraph: FanGraph,
  junction: number,
  isBuried: (edgeIndex: number) => boolean,
): FanMember[] {
  const fan = fanGraph.fans.get(junction) as readonly number[]
  return fan.flatMap((edgeIndex) => {
    let member: FanMember | null = { edgeIndex, end: junction }
    while (member !== null && isBuried(member.edgeIndex)) member = nextInLine(fanGraph, member)
    return member ?? []
  })
}

/** Whether no other piece meets the vertex. */
export function isFreeEnd({ fans }: FanGraph, vertex: number): boolean {
  return fans.get(vertex)?.length === 1
}

/** The one piece that goes on in the same line from the far end of `member`, or null. */
function nextInLine(fanGraph: FanGraph, member: FanMember): FanMember | null {
  const { vertices } = fanGraph.graph
  const joint = farEnd(fanGraph, member)
  const others = (fanGraph.fans.get(joint) ?? []).filter((other) => other !== member.edgeIndex)
  const [edgeIndex] = others
  if (edgeIndex === undefined || others.length > 1) return null
  const next: FanMember = { edgeIndex, end: joint }
  const [from, middle, to] = [member.end, joint, farEnd(fanGraph, next)].map(
    (vertex) => vertices[vertex] as Point,
  ) as [Point, Point, Point]
  return pointOnSegment(middle, from, to, LENGTH_TOLERANCE_MM) ? next : null
}

/** The vertex at the other end of a piece. */
export function farEnd({ graph }: FanGraph, { edgeIndex, end }: FanMember): number {
  const edge = graph.edges[edgeIndex] as GraphEdge
  return edge.a === end ? edge.b : edge.a
}
