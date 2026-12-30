import {
  dot,
  LENGTH_TOLERANCE_MM,
  leftNormal,
  lineIntersection,
  midpoint,
  pointOnSegment,
  subtract,
  type FinishRegionPart,
  type PlanEdge,
  type Point,
  type WallFaceId,
} from '../../core'

/** The visible face of a wall, as a person passes it who goes around with the room on the left. */
export interface CeilingWall extends PlanEdge {
  face: WallFaceId
  name: string
  lengthMm: number
}

/** The ceiling of a room in plan, in millimeters. */
export interface CeilingPlan {
  /** The faces around the room, counterclockwise. */
  outline: readonly Point[]
  /** The outer faces of the walls around each room inside the room. */
  holes: readonly (readonly Point[])[]
  /** The walls of the room, in the order of its scope. */
  walls: readonly CeilingWall[]
}

/** What the diagram of a ceiling shows of an area and behind it. */
export interface CeilingBackdrop {
  /** The convex pieces that a part of the area covers, with a finish or without one. */
  piecesOf: (part: FinishRegionPart) => readonly (readonly Point[])[]
  /** The pieces of the other areas that have a finish. */
  others: readonly (readonly Point[])[]
}

/** Where a person comes out who walks straight across the room from the middle of an edge. */
export interface PlaceAcross<Edge extends PlanEdge> {
  edge: Edge
  point: Point
  distanceMm: number
}

/** The nearest place straight across from the middle of an edge that has the room on its left. */
export function straightAcross<Edge extends PlanEdge>(
  { from, to }: PlanEdge,
  edges: readonly Edge[],
): PlaceAcross<Edge> | undefined {
  const middle = midpoint(from, to)
  const intoRoom = leftNormal(from, to)
  const places = edges.flatMap((edge) => {
    const point = lineIntersection(middle, intoRoom, edge.from, subtract(edge.to, edge.from))
    if (!point || !pointOnSegment(point, edge.from, edge.to, LENGTH_TOLERANCE_MM)) return []
    return [{ edge, point, distanceMm: dot(subtract(point, middle), intoRoom) }]
  })
  return places
    .filter(({ distanceMm }) => distanceMm > LENGTH_TOLERANCE_MM)
    .sort((one, other) => one.distanceMm - other.distanceMm)[0]
}
