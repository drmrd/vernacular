import { distance } from '../../geometry/point'
import { LEGACY_JUNCTION_MERGE_MM, LEGACY_TEE_SETTLED_MM } from '../../geometry/tolerance'
import type { Dimension, Floor, Opening, Point, Wall } from '../../model/types'
import type { ProjectShape } from '../types'
import { pointOnSegment, segmentIntersection } from './legacy-segment'
import { legacyWallGraph } from './legacy-wall-graph'

/** The counts the junction migration returns with the project it rewrote. */
export interface ExactJunctionReport {
  readonly endsMoved: number
  readonly largestMoveMm: number
  readonly wallsSetToNoLength: number
  readonly teesOnSecondRule: number
  readonly nearCrossingClusters: number
  readonly floorsAtPassLimit: readonly string[]
  readonly openingsClamped: number
}

type MutableReport = {
  -readonly [Key in keyof Omit<ExactJunctionReport, 'floorsAtPassLimit'>]: ExactJunctionReport[Key]
} & { readonly floorsAtPassLimit: string[] }

/** The vertices of the old graph, and the points they settled at once tees met their walls. */
interface SettledGraph {
  readonly vertices: readonly Point[]
  readonly settled: readonly Point[]
}

/** The indices of a wall's two ends in the old graph's vertex list. */
interface WallEnds {
  readonly start: number
  readonly end: number
}

/** A vertex the old graph split walls at that are not its own, in the order of the wall list. */
interface Tee {
  readonly vertex: number
  readonly metWalls: readonly WallEnds[]
}

const TEE_PASS_LIMIT = 8

/** A point within the merge distance of two lines that meet at 60 degrees or more is this close to their crossing. */
const TEE_CROSSING_REACH_MM = 2 * LEGACY_JUNCTION_MERGE_MM

/**
 * Writes the junctions of the old 1 mm graph rule into the walls of each floor. A wall the old
 * rule skipped, one whose ends are within the merge distance, gets its end set to its start, so
 * the derivation sets it aside as a wall of no length; it keeps its id and everything tied to it.
 * A wall that already has no length stays as it is. Every other end takes the point of the
 * vertex the old graph merged it into, so all ends at one junction are one point, and a vertex
 * the old graph split a wall at moves onto that wall's line.
 */
export function exactJunctions(project: ProjectShape): {
  readonly project: ProjectShape
  readonly report: ExactJunctionReport
} {
  const report: MutableReport = {
    endsMoved: 0,
    largestMoveMm: 0,
    wallsSetToNoLength: 0,
    teesOnSecondRule: 0,
    nearCrossingClusters: 0,
    floorsAtPassLimit: [],
    openingsClamped: 0,
  }
  const floors = project.floors
  if (!Array.isArray(floors)) {
    return { project, report }
  }
  const migratedFloors = (floors as Floor[]).map((floor) => {
    if (!Array.isArray(floor.walls)) return floor
    const { vertices } = legacyWallGraph(floor.walls)
    report.nearCrossingClusters += countNearCrossingClusters(
      wallEndsOf(floor.walls, vertices),
      vertices,
    )
    const graph = { vertices, settled: settleTees(floor, vertices, report) }
    const walls = floor.walls.map((wall) => migrateWall(wall, graph, report))
    return carryOpeningsAndDimensions(floor, walls, report)
  })
  return { project: { ...project, floors: migratedFloors }, report }
}

function migrateWall(wall: Wall, graph: SettledGraph, report: MutableReport): Wall {
  const length = distance(wall.start, wall.end)
  if (length === 0) return wall
  if (length <= LEGACY_JUNCTION_MERGE_MM) {
    report.wallsSetToNoLength += 1
    recordMove(wall.end, wall.start, report)
    return { ...wall, end: wall.start }
  }
  const start = junctionOf(wall.start, graph, report)
  const end = junctionOf(wall.end, graph, report)
  if (start === wall.start && end === wall.end) return wall
  return { ...wall, start, end }
}

function junctionOf(end: Point, graph: SettledGraph, report: MutableReport): Point {
  const junction = graph.settled[junctionIndex(end, graph.vertices)]
  // No vertex is within reach of an end with a malformed coordinate, not even the end itself.
  if (junction === undefined || (junction.x === end.x && junction.y === end.y)) return end
  recordMove(end, junction, report)
  return junction
}

/**
 * The old merge gave an end the first vertex within the merge distance, and every vertex added
 * after the ends is a crossing, so the first such vertex in the finished list is the end's own.
 */
function junctionIndex(end: Point, vertices: readonly Point[]): number {
  return vertices.findIndex((vertex) => distance(vertex, end) <= LEGACY_JUNCTION_MERGE_MM)
}

/**
 * Moves each tee onto the lines of the walls it meets, pass after pass, until no pass moves a
 * vertex by more than the settle limit. A floor that has not settled after the pass limit keeps
 * the last pass and is named in the report.
 */
function settleTees(floor: Floor, vertices: readonly Point[], report: MutableReport): Point[] {
  const settled = [...vertices]
  const tees = teesOf(floor.walls, vertices)
  const teesOnSecondRule = new Set<number>()
  let largestStep = Number.POSITIVE_INFINITY
  for (let pass = 0; pass < TEE_PASS_LIMIT && largestStep > LEGACY_TEE_SETTLED_MM; pass += 1) {
    largestStep = 0
    for (const tee of tees) {
      const from = pointAt(settled, tee.vertex)
      const { point, secondRule } = teeTarget(from, tee.metWalls, settled)
      if (secondRule) teesOnSecondRule.add(tee.vertex)
      largestStep = Math.max(largestStep, distance(from, point))
      settled[tee.vertex] = point
    }
  }
  report.teesOnSecondRule += teesOnSecondRule.size
  if (largestStep > LEGACY_TEE_SETTLED_MM) report.floorsAtPassLimit.push(floor.id)
  return settled
}

/** The vertices of the ends of each wall the old graph kept, in the order of the wall list. */
function wallEndsOf(walls: readonly Wall[], vertices: readonly Point[]): WallEnds[] {
  return walls
    .filter((wall) => !(distance(wall.start, wall.end) <= LEGACY_JUNCTION_MERGE_MM))
    .map((wall) => ({
      start: junctionIndex(wall.start, vertices),
      end: junctionIndex(wall.end, vertices),
    }))
}

function teesOf(walls: readonly Wall[], vertices: readonly Point[]): Tee[] {
  const wallEnds = wallEndsOf(walls, vertices)
  const endVertices = new Set(wallEnds.flatMap((ends) => [ends.start, ends.end]))
  return [...endVertices]
    .map((vertex) => ({
      vertex,
      metWalls: wallEnds.filter((ends) => splitsWallAt(vertex, ends, vertices)),
    }))
    .filter((tee) => tee.metWalls.length > 0)
}

/** The old graph's split rule: a vertex within the merge distance of a wall it is not an end of. */
function splitsWallAt(vertex: number, ends: WallEnds, vertices: readonly Point[]): boolean {
  if (vertex === ends.start || vertex === ends.end) return false
  const start = pointAt(vertices, ends.start)
  const end = pointAt(vertices, ends.end)
  return pointOnSegment(pointAt(vertices, vertex), start, end, LEGACY_JUNCTION_MERGE_MM)
}

/**
 * A tee on one wall goes to the nearest point of its line. A tee on two or more goes to the
 * crossing of the first two lines when that is within reach, else onto the first line by the
 * second rule.
 */
function teeTarget(
  from: Point,
  metWalls: readonly WallEnds[],
  settled: readonly Point[],
): { readonly point: Point; readonly secondRule: boolean } {
  const [first, second] = metWalls as [WallEnds, ...WallEnds[]]
  const onFirstLine = nearestOnLine(from, first, settled)
  if (second === undefined) return { point: onFirstLine, secondRule: false }
  const crossing = lineCrossing(first, second, settled)
  // Parallel lines have no finite crossing, so the reach test sends them to the second rule.
  const crossingInReach = distance(from, crossing) <= TEE_CROSSING_REACH_MM
  return { point: crossingInReach ? crossing : onFirstLine, secondRule: !crossingInReach }
}

function nearestOnLine(point: Point, line: WallEnds, settled: readonly Point[]): Point {
  const start = pointAt(settled, line.start)
  const end = pointAt(settled, line.end)
  const dx = end.x - start.x
  const dy = end.y - start.y
  const along = ((point.x - start.x) * dx + (point.y - start.y) * dy) / (dx * dx + dy * dy)
  return { x: start.x + along * dx, y: start.y + along * dy }
}

function lineCrossing(first: WallEnds, second: WallEnds, settled: readonly Point[]): Point {
  const firstStart = pointAt(settled, first.start)
  const firstEnd = pointAt(settled, first.end)
  const secondStart = pointAt(settled, second.start)
  const secondEnd = pointAt(settled, second.end)
  const firstX = firstEnd.x - firstStart.x
  const firstY = firstEnd.y - firstStart.y
  const secondX = secondEnd.x - secondStart.x
  const secondY = secondEnd.y - secondStart.y
  const along =
    ((secondStart.x - firstStart.x) * secondY - (secondStart.y - firstStart.y) * secondX) /
    (firstX * secondY - firstY * secondX)
  return { x: firstStart.x + along * firstX, y: firstStart.y + along * firstY }
}

/**
 * A vertex away from every wall end that the old merge gave two or more different crossings of
 * wall middles. The new rule keeps those crossings apart, and moving ends cannot join them.
 */
function countNearCrossingClusters(
  wallEnds: readonly WallEnds[],
  vertices: readonly Point[],
): number {
  const endVertices = new Set(wallEnds.flatMap((ends) => [ends.start, ends.end]))
  const crossingsAt = new Map<number, Point[]>()
  for (const [position, first] of wallEnds.entries()) {
    for (const second of wallEnds.slice(position + 1)) {
      const crossing = segmentIntersection(
        pointAt(vertices, first.start),
        pointAt(vertices, first.end),
        pointAt(vertices, second.start),
        pointAt(vertices, second.end),
      )
      if (crossing === null) continue
      const vertex = junctionIndex(crossing, vertices)
      if (endVertices.has(vertex)) continue
      crossingsAt.set(vertex, [...(crossingsAt.get(vertex) ?? []), crossing])
    }
  }
  return [...crossingsAt.values()].filter(([first, ...others]) =>
    others.some((crossing) => first !== undefined && distance(first, crossing) > 0),
  ).length
}

/**
 * Openings keep the plan point of their centers and dimension points on a moved end move with it.
 * A floor without a list of openings or dimensions keeps that field as it is.
 */
function carryOpeningsAndDimensions(floor: Floor, walls: Wall[], report: MutableReport): Floor {
  const moves = floor.walls.flatMap((wall, index) => [
    { from: wall.start, to: walls[index]?.start ?? wall.start },
    { from: wall.end, to: walls[index]?.end ?? wall.end },
  ])
  const carryPoint = (point: Point): Point =>
    moves.find(({ from }) => from.x === point.x && from.y === point.y)?.to ?? point
  const carryDimension = (dimension: Dimension): Dimension => {
    const start = carryPoint(dimension.start)
    const end = carryPoint(dimension.end)
    return start === dimension.start && end === dimension.end
      ? dimension
      : { ...dimension, start, end }
  }
  return {
    ...floor,
    walls,
    ...(Array.isArray(floor.openings) && {
      openings: floor.openings.map((opening) => carryOpening(opening, { floor, walls }, report)),
    }),
    ...(Array.isArray(floor.dimensions) && { dimensions: floor.dimensions.map(carryDimension) }),
  }
}

/**
 * The opening's center keeps its plan point, projected onto the new wall line, and is clamped
 * so that the opening ends at a wall end it would reach past. A wall set to no length keeps its
 * openings as they are, since it has no line to project onto.
 */
function carryOpening(
  opening: Opening,
  { floor, walls }: { readonly floor: Floor; readonly walls: readonly Wall[] },
  report: MutableReport,
): Opening {
  const index = floor.walls.findIndex((wall) => wall.id === opening.hostWallId)
  const before = floor.walls[index]
  const after = walls[index]
  if (before === undefined || after === undefined || before === after) return opening
  const length = distance(after.start, after.end)
  if (length === 0) return opening
  const along = opening.position / distance(before.start, before.end)
  const center = {
    x: before.start.x + along * (before.end.x - before.start.x),
    y: before.start.y + along * (before.end.y - before.start.y),
  }
  const carried =
    ((center.x - after.start.x) * (after.end.x - after.start.x) +
      (center.y - after.start.y) * (after.end.y - after.start.y)) /
    length
  const halfWidth = opening.width / 2
  const position = Math.min(Math.max(carried, halfWidth), length - halfWidth)
  if (position !== carried) report.openingsClamped += 1
  return { ...opening, position }
}

/** A malformed end has no vertex; its point is not a number, so it lies on no line. */
function pointAt(points: readonly Point[], index: number): Point {
  return points[index] ?? { x: Number.NaN, y: Number.NaN }
}

function recordMove(from: Point, to: Point, report: MutableReport): void {
  report.endsMoved += 1
  report.largestMoveMm = Math.max(report.largestMoveMm, distance(from, to))
}
