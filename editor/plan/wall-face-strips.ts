import {
  clipConvexPolygon,
  distance,
  dot,
  halfPlaneLeftOf,
  leftNormal,
  LENGTH_TOLERANCE_MM,
  lineIntersection,
  pathEnd,
  pathStart,
  shift,
  solidSpans,
  subtract,
  unit,
  wallFaceOffsets,
  type PlanarGraph,
  type Point,
  type WallFaceGap,
  type WallFaceId,
  type WallFootprint,
  type WallSceneNode,
} from '../../core'
import { projectPointOntoWall } from './opening-geometry'
import { strippedWallId } from './plan-wall-graph'

/** The drawn walls as the strips read them. */
export interface StripWalls {
  readonly graph: PlanarGraph
  /** The authored walls, never the runs of `paintWallRuns`. */
  readonly walls: readonly WallSceneNode[]
  readonly thicknessByEdge: readonly number[]
  /** The clear spans of each edge, as `wallFaceGeometry` takes them. */
  readonly gapsByEdge: readonly (readonly WallFaceGap[])[]
}

/** Distances from the face of the wall, away from the wall, in plan millimeters. */
export interface StripReach {
  readonly fromMm: number
  readonly toMm: number
}

/** One side of a graph edge. */
export interface FacePlace {
  /** The raw wall id, without the scene-node prefix. */
  readonly wallId: string
  readonly side: 'left' | 'right'
  /** The middle of the edge, or of its part between two cuts, from the start of the authored wall. */
  readonly alongMm: number
}

export interface FaceStrip extends FacePlace {
  /** Three to six corners, convex. */
  readonly ring: readonly Point[]
}

/** The distances from the start of an authored wall at which the strips of one of its sides end. */
export type CutsBeside = (face: WallFaceId) => readonly number[]

/** Which places have a strip. Without cuts, a place stands for its whole edge. */
export interface StripChoice {
  (place: FacePlace): boolean
  readonly cutsBeside?: CutsBeside | undefined
}

/** The two ends of a graph edge. */
interface EdgeRun {
  start: Point
  end: Point
}

/** One side of a graph edge between two cuts, with what its strips are cut from. */
interface EdgeSide {
  place: FacePlace
  edgeIndex: number
  run: EdgeRun
  /** Distances from the start of the edge. */
  between: WallFaceGap
}

type FaceLine = readonly [Point, Point]

const FACE_SIDES = ['left', 'right'] as const

/** One strip for each standing stretch of each wanted side, or of its part between two cuts. */
export function wallFaceStrips(
  walls: StripWalls,
  reach: StripReach,
  wanted: StripChoice,
): FaceStrip[] {
  const sides = edgeSides(walls, wanted.cutsBeside).filter(({ place }) => wanted(place))
  if (sides.length === 0) return []
  const thicknessByEdge = [...walls.thicknessByEdge]
  const inner = wallFaceOffsets(walls.graph, thicknessByEdge, reach.fromMm)
  const outer = wallFaceOffsets(walls.graph, thicknessByEdge, reach.toMm)
  return sides.flatMap(({ place, edgeIndex, run, between }) => {
    const ring = ringBetween(
      lineOnSide(inner[edgeIndex] as WallFootprint, place.side),
      lineOnSide(outer[edgeIndex] as WallFootprint, place.side),
      run,
    )
    const gaps = walls.gapsByEdge[edgeIndex] as readonly WallFaceGap[]
    return solidSpans(distance(run.start, run.end), gaps)
      .map(({ from, to }) => ({
        from: Math.max(from, between.from),
        to: Math.min(to, between.to),
      }))
      .map((span) => ringOnSpan(ring, run, span))
      .filter((piece) => piece.length > 0)
      .map((piece) => ({ ...place, ring: piece }))
  })
}

/** Both sides of every edge, in edge order. An edge runs the way its wall is drawn. */
function edgeSides({ graph, walls }: StripWalls, cutsBeside: CutsBeside = () => []): EdgeSide[] {
  const wallById = new Map(walls.map((wall) => [strippedWallId(wall), wall]))
  return graph.edges.flatMap(({ a, b, wallId }, edgeIndex) => {
    const run = { start: graph.vertices[a] as Point, end: graph.vertices[b] as Point }
    const { path } = wallById.get(wallId) as WallSceneNode
    const startMm = projectPointOntoWall(pathStart(path), pathEnd(path), run.start)
    return FACE_SIDES.flatMap((side) => {
      const cuts = cutsBeside({ wallId, side }).map((cutMm) => cutMm - startMm)
      return partsBetween(cuts, distance(run.start, run.end)).map((between) => ({
        place: { wallId, side, alongMm: startMm + (between.from + between.to) / 2 },
        edgeIndex,
        run,
        between,
      }))
    })
  })
}

/** The parts of an edge between the cuts on it, or the whole edge. */
function partsBetween(cuts: readonly number[], lengthMm: number): WallFaceGap[] {
  const onEdge = cuts.filter((cutMm) => cutMm > 0 && cutMm < lengthMm).sort((a, b) => a - b)
  const starts = [0, ...onEdge]
  return starts.map((from, index) => ({ from, to: starts[index + 1] ?? lengthMm }))
}

function lineOnSide(corners: WallFootprint, side: FacePlace['side']): FaceLine {
  return side === 'left' ? [corners.aPlus, corners.bPlus] : [corners.aMinus, corners.bMinus]
}

/**
 * The ring between two lines beside one side of an edge. Where the outer line runs against the
 * edge, the two ends cross before they reach it, and the ring ends in that crossing. An inner line
 * with no length along the edge leaves nothing to draw.
 */
function ringBetween(inner: FaceLine, outer: FaceLine, run: EdgeRun): Point[] {
  if (lengthAlong(inner, run) <= LENGTH_TOLERANCE_MM) return []
  if (lengthAlong(outer, run) > 0) return [inner[0], inner[1], outer[1], outer[0]]
  const crossing = lineIntersection(
    inner[0],
    subtract(outer[0], inner[0]),
    inner[1],
    subtract(outer[1], inner[1]),
  )
  // The ends lean toward each other here, so they are not parallel.
  return [inner[0], inner[1], crossing as Point]
}

/** The length of a line in the direction of an edge; negative where it runs against the edge. */
function lengthAlong([from, to]: FaceLine, { start, end }: EdgeRun): number {
  return dot(subtract(to, from), unit(subtract(end, start)))
}

/**
 * The part of a ring on one standing span. Only a jamb cuts it: at an end of the edge the ring
 * keeps its miter, which can reach past the junction.
 */
function ringOnSpan(ring: readonly Point[], run: EdgeRun, span: WallFaceGap): readonly Point[] {
  const { start, end } = run
  const normal = leftNormal(start, end)
  const jambAt = (alongMm: number) => shift(start, unit(subtract(end, start)), alongMm)
  let piece = ring
  if (span.from > 0) {
    const jamb = jambAt(span.from)
    piece = clipConvexPolygon(piece, halfPlaneLeftOf(shift(jamb, normal, 1), jamb))
  }
  if (span.to < distance(start, end)) {
    const jamb = jambAt(span.to)
    piece = clipConvexPolygon(piece, halfPlaneLeftOf(jamb, shift(jamb, normal, 1)))
  }
  return piece
}
