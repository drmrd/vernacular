import {
  effectiveWallThickness,
  pathEnd,
  pathStart,
  type PlanarGraph,
  type Point,
  type WallFaceGap,
  type WallSceneNode,
} from '../../core'
import type { recordingContext } from './draw-plan-test-fixtures'
import { projectPointOntoWall } from './opening-geometry'
import { planWallGeometry, strippedWallId } from './plan-wall-graph'
import { screenToWorld, type Viewport } from './viewport'
import type { StripWalls } from './wall-face-strips'

type PaintedPaths = Pick<ReturnType<typeof recordingContext>, 'paintedPaths'>

const THOUSANDTHS_PER_UNIT = 1000

/** Rounds away the noise of a trip through screen pixels, and turns -0 into 0. */
const thousandth = (value: number): number =>
  Math.round(value * THOUSANDTHS_PER_UNIT) / THOUSANDTHS_PER_UNIT + 0

/** A stretch of one authored wall that an opening leaves clear, measured from the wall's start. */
export interface ClearSpan {
  readonly wallId: string
  readonly from: number
  readonly to: number
}

function clearOfEdge(
  wall: WallSceneNode,
  ends: readonly Point[],
  clear: readonly ClearSpan[],
): WallFaceGap[] {
  const [start, end] = [pathStart(wall.path), pathEnd(wall.path)]
  const [a = 0, b = 0] = ends.map((point) => projectPointOntoWall(start, end, point))
  return clear
    .filter((span) => span.wallId === strippedWallId(wall))
    .map(({ from, to }) => (b >= a ? [from - a, to - a] : [a - to, a - from]))
    .map(([from = 0, to = 0]) => ({ from: Math.max(from, 0), to: Math.min(to, Math.abs(b - a)) }))
    .filter((gap) => gap.to > gap.from)
}

/** What the strips of `walls` are built from, with `clear` cut out of the edges it lies on. */
export function stripWallsOf(
  walls: readonly WallSceneNode[],
  clear: readonly ClearSpan[] = [],
): StripWalls {
  const graph: PlanarGraph = planWallGeometry(walls).graph
  const authored = (id: string) => walls.find((wall) => strippedWallId(wall) === id)!
  return {
    graph,
    walls,
    thicknessByEdge: graph.edges.map((edge) => effectiveWallThickness(authored(edge.wallId))),
    gapsByEdge: graph.edges.map((edge) => {
      const ends = [graph.vertices[edge.a]!, graph.vertices[edge.b]!]
      return clearOfEdge(authored(edge.wallId), ends, clear)
    }),
  }
}

/** The rings of every `paint` of one style, in plan millimeters. */
function ringsOf(
  recorder: PaintedPaths,
  { paint, style }: { paint: 'fill' | 'stroke'; style: string },
  viewport: Viewport,
): Point[][] {
  return recorder.paintedPaths
    .filter((path) => path.paint === paint && path.style === style)
    .flatMap((path) => path.rings)
    .map((ring) => ring.map(([x, y]) => screenToWorld({ x, y }, viewport)))
}

/** The rings filled in `style`, in plan millimeters. */
export function fillsOf(recorder: PaintedPaths, style: string, viewport: Viewport): Point[][] {
  return ringsOf(recorder, { paint: 'fill', style }, viewport)
}

/** The lines stroked in `style`, in plan millimeters. */
export function strokesOf(recorder: PaintedPaths, style: string, viewport: Viewport): Point[][] {
  return ringsOf(recorder, { paint: 'stroke', style }, viewport)
}

export const ring = (...corners: readonly (readonly [number, number])[]): Point[] =>
  corners.map(([x, y]) => ({ x, y }))

/** The corners of a ring, each once, in an order that does not depend on where the ring starts. */
export function cornersOf(corners: readonly Point[]): Point[] {
  const rounded = corners.map(({ x, y }) => ({ x: thousandth(x), y: thousandth(y) }))
  const unique = new Map(rounded.map((point) => [`${point.x},${point.y}`, point]))
  return [...unique.values()].sort((a, b) => a.x - b.x || a.y - b.y)
}

/** Rings as sets of corners, in an order that does not depend on how they were painted. */
export function sorted(rings: readonly (readonly Point[])[]): Point[][] {
  const key = (corners: Point[]) => JSON.stringify(corners)
  return rings.map(cornersOf).sort((a, b) => key(a).localeCompare(key(b)))
}

/** The box of a strip beside a wall along x: its stretch, and the y of its two long edges. */
export interface Box {
  from: number
  to: number
  /** The y of the edge nearer to y = 0. */
  near: number
  far: number
}

function boxOf(corners: readonly Point[]): Box {
  const xs = corners.map(({ x }) => thousandth(x))
  const ys = corners.map(({ y }) => thousandth(y)).sort((a, b) => Math.abs(a) - Math.abs(b))
  return { from: Math.min(...xs), to: Math.max(...xs), near: ys[0]!, far: ys[ys.length - 1]! }
}

/** The boxes of strips beside walls along x, from the lowest y up and then from the left. */
export function boxesAlongX(rings: readonly (readonly Point[])[]): Box[] {
  return rings.map(boxOf).sort((a, b) => a.near - b.near || a.from - b.from)
}
