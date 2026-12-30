import { convexParts } from '../geometry/convex-parts'
import { subtractConvexPolygons } from '../geometry/convex-subtract'
import { ringEdges } from '../geometry/ring-edges'
import { pointOnSegment } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { type WallFaceGap, wallFaceGeometry, type WallFaceStretch } from '../geometry/wall-face'
import type { Point } from '../model/types'
import { canonicalOuterLoop } from '../scene/winding'

import { type FanMember, farEnd, standingFan } from './buried-wall-ends'
import {
  type BodiesAt,
  bodiesMeeting,
  type FaceLine,
  partWithoutMouths,
  reachingPast,
  type WallBody,
  type WallEnd,
  withoutHiddenEnds,
} from './face-mouths'
import { junctionFans, type JunctionFans } from './junction-fans'
import { simpleLoops } from './junction-fill'
import {
  type JunctionOpeningInput,
  junctionOf,
  openingGroundAt,
  type WallCutInput,
} from './junction-openings'
import { isPointFootprint, type WallFootprint } from './wall-footprint'
import type { GraphEdge, PlanarGraph } from './wall-graph'
import { wallJunctions } from './wall-junctions'

/** What a horizontal cut through the walls of a floor shows. */
export interface WallCut {
  /** The stretches of each graph edge that its gaps leave standing, in the order of the graph. */
  readonly stretches: readonly WallFaceStretch[][]
  /**
   * The cut material of all walls and junctions, as rings that do not cross themselves. All of
   * them run counterclockwise, so one path with every ring fills whole where two of them overlap.
   */
  readonly solid: readonly Point[][]
  /**
   * For each edge of the graph, the face lines to stroke, in the order of its stretches, the plus
   * face first. A line is open where the end of a thinner wall stands on it or hides it (ADR-0331,
   * decision 10).
   */
  readonly faceLines: readonly (readonly FaceLine[])[]
}

/**
 * Cuts the walls of a floor. The pieces of the walls that meet at a junction can stop short of
 * each other and leave a core open between them. The junction fills close it, here as in the 3D
 * walls (ADR-0082), less the openings beside the junction.
 */
export function cutWalls(input: WallCutInput): WallCut {
  const { graph, thicknessByEdge, gapsByEdge } = input
  const fans = junctionFans(graph)
  const { footprints, fills, endFootprints } = wallJunctions(graph, thicknessByEdge, { fans })
  const stretches = graph.edges.map((edge, index) =>
    wallFaceGeometry({
      ...edgeRun(graph, edge),
      corners: footprints[index] as WallFootprint,
      gaps: gapsOf(gapsByEdge, index),
    }),
  )
  const pieces = stretches.flat().flatMap(({ poche }) => simpleLoops([...poche]))
  const cores = fills.map((fill) => ({
    junction: junctionOf(graph, fill),
    ...clearOfOpenings({ ...input, footprints: endFootprints, fill }),
  }))
  return {
    stretches,
    solid: [
      ...pieces.map(canonicalOuterLoop),
      ...cores.flatMap(({ clear, held }) => [...clear, ...held]),
    ],
    faceLines: strokedFaceLines({
      graph,
      thicknessByEdge,
      fans,
      footprints,
      endFootprints,
      stretches,
      cores,
    }),
  }
}

/** What stays of a junction fill beside the openings. */
interface ClearedFill {
  /** The parts of the fill outside the openings. */
  readonly clear: readonly Point[][]
  /** The pieces of other walls that stand inside the openings. */
  readonly held: readonly Point[][]
}

/** The cut material of a junction, with the junction itself. */
interface JunctionCore extends ClearedFill {
  /** Index into the vertices of the graph. */
  readonly junction: number
}

/** The cut material of a floor by edge and by junction. */
interface CutMaterial {
  readonly graph: PlanarGraph
  readonly thicknessByEdge: readonly number[]
  readonly fans: JunctionFans
  readonly footprints: readonly WallFootprint[]
  /** The footprints before a short piece that draws nothing becomes one point, as a buried one is. */
  readonly endFootprints: readonly WallFootprint[]
  readonly stretches: readonly WallFaceStretch[][]
  readonly cores: readonly JunctionCore[]
}

/** The face lines of each edge, open where other cut material near it stands on them or hides an end. */
function strokedFaceLines(cut: CutMaterial): FaceLine[][] {
  const bodiesByEdge = bodiesReachingFaces(cut)
  return cut.footprints.map(({ aPlus, aMinus, bPlus, bMinus }, edgeIndex) => {
    const bodiesAt = bodiesByEdge.get(edgeIndex) as BodiesAt
    const strokedPlus = strokesBeside([aPlus, bPlus], bodiesAt([aPlus, bPlus]))
    const strokedMinus = strokesBeside([aMinus, bMinus], bodiesAt([bMinus, aMinus]))
    return (cut.stretches[edgeIndex] as WallFaceStretch[]).flatMap(({ plusFace, minusFace }) => [
      ...strokedPlus(plusFace),
      ...strokedMinus(minusFace),
    ])
  })
}

/** What the bodies leave to stroke of a part of `face`. */
function strokesBeside(
  face: FaceLine,
  bodies: readonly WallBody[],
): (part: FaceLine) => readonly FaceLine[] {
  const sides = bodies.flatMap(ringEdges).map(({ from, to }): WallEnd => [from, to])
  return (part) =>
    withoutHiddenEnds(part, bodies).flatMap((shown) => partWithoutMouths(face, shown, sides))
}

/**
 * For each edge, the bodies that reach out past a face of it. The pieces of one straight run share
 * their bodies, so each run is looked up once.
 */
function bodiesReachingFaces(cut: CutMaterial): ReadonlyMap<number, BodiesAt> {
  const fansByEdge = standingFansByEdge(cut)
  const bodiesByEdge = new Map<number, BodiesAt>()
  for (const edgeIndex of cut.graph.edges.keys()) {
    if (bodiesByEdge.has(edgeIndex)) continue
    const run = straightRun(cut, edgeIndex, fansByEdge)
    const bodiesAt = reachingPast(bodiesMeeting(bodiesBeside(cut, run, fansByEdge)))
    for (const piece of run) bodiesByEdge.set(piece, bodiesAt)
  }
  return bodiesByEdge
}

/**
 * The edges of one thickness that go on from each other in a straight line, `first` among them.
 * Walls that end on the far side can split a thick wall before or inside the mouth of a thin one,
 * and the thin wall then meets only one of the pieces.
 */
function straightRun(
  cut: CutMaterial,
  first: number,
  fansByEdge: StandingFansByEdge,
): ReadonlySet<number> {
  const run = new Set([first])
  // The loop also visits the pieces that it adds.
  for (const edgeIndex of run) {
    for (const next of piecesGoingOnFrom(cut, edgeIndex, fansByEdge)) run.add(next)
  }
  return run
}

/** The edges as thick as this one that go on in line with it from a junction where it stands. */
function piecesGoingOnFrom(
  cut: CutMaterial,
  edgeIndex: number,
  fansByEdge: StandingFansByEdge,
): number[] {
  const { graph, thicknessByEdge } = cut
  const farPoint = (member: FanMember): Point => graph.vertices[farEnd(cut, member)] as Point
  return (fansByEdge.get(edgeIndex) ?? []).flatMap(({ junction, members }) => {
    const own = members.find((member) => member.edgeIndex === edgeIndex) as FanMember
    return members
      .filter((other) => thicknessByEdge[other.edgeIndex] === thicknessByEdge[edgeIndex])
      .filter((other) =>
        pointOnSegment(
          graph.vertices[junction] as Point,
          farPoint(own),
          farPoint(other),
          LENGTH_TOLERANCE_MM,
        ),
      )
      .map((other) => other.edgeIndex)
  })
}

/** The pieces that stand at a junction. */
interface StandingFan {
  readonly junction: number
  readonly members: readonly FanMember[]
}

/** For each edge, the standing pieces of every junction where it is one of them. */
type StandingFansByEdge = ReadonlyMap<number, readonly StandingFan[]>

/**
 * A wall that goes on from a buried piece stands at the junction of that piece, which is not one of
 * its own ends in the graph.
 */
function standingFansByEdge(cut: CutMaterial): StandingFansByEdge {
  const isBuried = (edgeIndex: number): boolean =>
    isPointFootprint(cut.endFootprints[edgeIndex] as WallFootprint)
  const fansByEdge = new Map<number, readonly StandingFan[]>()
  for (const junction of cut.fans.keys()) {
    const members = standingFan(cut, junction, isBuried)
    for (const { edgeIndex } of members) {
      fansByEdge.set(edgeIndex, [...(fansByEdge.get(edgeIndex) ?? []), { junction, members }])
    }
  }
  return fansByEdge
}

/**
 * The thinner walls and the fills that meet a straight run at the junctions where its pieces stand.
 * A wall no thinner than the run is not looked at. The pieces held in an opening are left out: they
 * can be part of the wall of the run itself.
 */
function bodiesBeside(
  cut: CutMaterial,
  run: ReadonlySet<number>,
  fansByEdge: StandingFansByEdge,
): WallBody[] {
  const { thicknessByEdge, stretches, cores } = cut
  const meeting = [...run].flatMap((piece) =>
    (fansByEdge.get(piece) ?? [])
      .flatMap(({ members }) => members.map(({ edgeIndex }) => edgeIndex))
      .filter((other) => (thicknessByEdge[other] as number) < (thicknessByEdge[piece] as number)),
  )
  const junctions = new Set(
    [...run].flatMap((piece) => fansByEdge.get(piece) ?? []).map(({ junction }) => junction),
  )
  return [
    ...[...new Set(meeting)]
      .flatMap((other) => stretches[other] as WallFaceStretch[])
      .map(({ poche }) => poche),
    ...cores
      .filter(({ junction }) => junctions.has(junction))
      .flatMap(({ clear }) => clear)
      .flatMap(convexParts),
  ]
}

function gapsOf(gapsByEdge: WallCutInput['gapsByEdge'], edgeIndex: number): readonly WallFaceGap[] {
  return gapsByEdge[edgeIndex] as readonly WallFaceGap[]
}

interface EdgeRun {
  readonly start: Point
  readonly end: Point
}

function edgeRun(graph: PlanarGraph, edge: GraphEdge): EdgeRun {
  return { start: graph.vertices[edge.a] as Point, end: graph.vertices[edge.b] as Point }
}

/** Cuts the openings beside a junction out of its fill. */
function clearOfOpenings(input: JunctionOpeningInput): ClearedFill {
  const { polygon } = input.fill
  const grounds = openingGroundAt(input)
  if (grounds.length === 0) return { clear: [polygon], held: [] }
  const openings = grounds.flatMap(({ parts }) => parts)
  const outside = (part: Point[]): Point[][] => subtractConvexPolygons(part, openings)
  return {
    clear: convexParts(polygon).flatMap(outside),
    held: grounds.flatMap(({ heldByOthers }) => heldByOthers).flatMap(outside),
  }
}
