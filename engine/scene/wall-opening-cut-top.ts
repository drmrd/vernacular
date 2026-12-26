import * as THREE from 'three'

import {
  LENGTH_TOLERANCE_MM,
  WALL_NODE_PREFIX,
  distance,
  distanceToSegment,
  dot,
  planToWorld,
  shift,
  snappedPointBetween,
  subtract,
  type Point,
  type WallFootprint,
  type WallSceneNode,
} from '../../core'

import {
  COMPONENTS_PER_VERTEX,
  reverseTriangleWinding,
  thicknessSpanningQuad,
  type GeometrySection,
} from './geometry-utils'
import { contourSegments, wallOutsideApertures, type ElevationSegment } from './wall-aperture-union'
import { cutSolidOver, distinct, type CutSolidSide } from './wall-cut-top'
import { matchedHoleLoops } from './wall-opening-outline'
import type { EdgeOpening } from './wall-opening-runs'
import { standsOn, wallFaceSection } from './wall-prism'

const CORNERS_PER_TRIANGLE = 3

/** Half the centerline thickness lands the face on either wall surface. */
export const SIDE_INTERIOR = 1
export const SIDE_EXTERIOR = -1

/**
 * The edge-local frame the profile path works in: distance along the edge (`u`,
 * from vertex `a`) by height (`v`). `along` and `normal` are the unit axes, and
 * `normal` is the left-hand normal of `along` (matching `core/topology/openings`).
 * `footprint` is the edge's mitered ground plan, so the outer boundary follows the
 * miter rather than squaring its ends.
 */
export interface EdgeFrame {
  a: Point
  along: Point
  normal: Point
  length: number
  height: number
  thickness: number
  footprint: WallFootprint
}

/**
 * The distance of the point along the edge, set to an end of the edge that it misses only by rounding.
 * A void is cut off at exactly that end, and a sliver between them would count as wall.
 */
function distanceAlongEdge(frame: EdgeFrame, point: Point): number {
  const along = dot(subtract(point, frame.a), frame.along)
  return [0, frame.length].find((end) => Math.abs(along - end) <= LENGTH_TOLERANCE_MM) ?? along
}

/** The upright face of the cut solid as a counterclockwise loop from the base to its top line. */
function panelLoop(frame: EdgeFrame, panel: CutSolidSide): THREE.Vector2[] {
  const topCorner = (point: Point, height: number): THREE.Vector2 =>
    new THREE.Vector2(distanceAlongEdge(frame, point), height)
  const [start, end] = [
    topCorner(panel.from, panel.heightAtFrom),
    topCorner(panel.to, panel.heightAtTo),
  ].sort((first, second) => first.x - second.x) as [THREE.Vector2, THREE.Vector2]
  return [new THREE.Vector2(start.x, 0), new THREE.Vector2(end.x, 0), end, start]
}

/** An edge-local point on the face of the wall on `side`, in world space. */
export function toWorld(frame: EdgeFrame, { x, y }: THREE.Vector2, side: number): THREE.Vector3 {
  const onCenterline = shift(frame.a, frame.along, x)
  const world = planToWorld(shift(onCenterline, frame.normal, (side * frame.thickness) / 2), y)
  return new THREE.Vector3(world.x, world.y, world.z)
}

/** The quad across the thickness of the wall under the elevation edge `from -> to`. */
export function thicknessQuadAlong(
  [from, to]: ElevationSegment,
  worldAt: (uv: THREE.Vector2, side: number) => THREE.Vector3,
): number[] {
  return thicknessSpanningQuad([
    worldAt(from, SIDE_INTERIOR),
    worldAt(to, SIDE_INTERIOR),
    worldAt(to, SIDE_EXTERIOR),
    worldAt(from, SIDE_EXTERIOR),
  ])
}

/** The part of one long face that is under its top line and outside the voids. */
function longFacePositions(frame: EdgeFrame, loops: THREE.Vector2[][], side: number): number[] {
  const { points, triangles } = wallOutsideApertures([], loops)
  const outward = side === SIDE_INTERIOR ? reverseTriangleWinding(triangles) : triangles
  return outward.flat().flatMap((index) => toWorld(frame, points[index]!, side).toArray())
}

/** A clockwise loop, which takes one from the winding inside it. */
function clockwiseRectangle(min: THREE.Vector2, max: THREE.Vector2): THREE.Vector2[] {
  return [min, new THREE.Vector2(min.x, max.y), max, new THREE.Vector2(max.x, min.y)]
}

function surroundingLoop(panels: THREE.Vector2[][]): THREE.Vector2[] {
  const { min, max } = new THREE.Box2().setFromPoints(panels.flat())
  return clockwiseRectangle(min, max)
}

function liesOnLoop([from, to]: ElevationSegment, loop: THREE.Vector2[]): boolean {
  const middle = from.clone().lerp(to, 1 / 2)
  return contourSegments(loop).some(
    ([start, end]) => distanceToSegment(middle, start, end) <= LENGTH_TOLERANCE_MM,
  )
}

/**
 * The faces that line the voids where wall stands beside them on both long faces, so up to the lower
 * of the two top lines. The panels of both faces wind to two there and the loop around them takes
 * one off, which leaves solid wall only where both faces have a panel.
 */
function revealPositions(
  frame: EdgeFrame,
  panels: THREE.Vector2[][],
  voids: THREE.Vector2[][],
): number[] {
  const { reveals } = wallOutsideApertures([], [...panels, surroundingLoop(panels), ...voids])
  return reveals
    .filter((segment) => voids.some((loop) => liesOnLoop(segment, loop)))
    .flatMap((segment) => thicknessQuadAlong(segment, (uv, side) => toWorld(frame, uv, side)))
}

/** The bottom and the top of each void at the end of the run where the void runs on past it. */
function voidSpansAt(frame: EdgeFrame, end: number, openings: EdgeOpening[]): [number, number][] {
  const runningOn = openings.filter((entry) => entry.clippedEnds.includes(end))
  return matchedHoleLoops(frame, runningOn).map((loop) => {
    const heights = loop.filter(({ x }) => x === end).map(({ y }) => y)
    return [Math.min(...heights), Math.max(...heights)]
  })
}

/** An upright end face without the voids that run on past it, in the plane of distance across by height. */
function endFacePositions(panel: CutSolidSide, voidSpans: [number, number][]): number[] {
  const { from, to, heightAtFrom, heightAtTo } = panel
  const width = distance(from, to)
  const face = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(width, 0),
    new THREE.Vector2(width, heightAtTo),
    new THREE.Vector2(0, heightAtFrom),
  ]
  const voids = voidSpans.map(([bottom, top]) =>
    clockwiseRectangle(new THREE.Vector2(0, bottom), new THREE.Vector2(width, top)),
  )
  const { points, triangles } = wallOutsideApertures(face, voids)
  return triangles.flat().flatMap((index) => {
    const corner = points[index]!
    const { x, y, z } = planToWorld(snappedPointBetween(from, to, corner.x / width), corner.y)
    return [x, y, z]
  })
}

/** The upright faces at the two ends of the wall and at the steps in its top. */
function endAndStepPositions(
  frame: EdgeFrame,
  panels: CutSolidSide[],
  openings: EdgeOpening[],
): number[] {
  const { aPlus, bPlus, bMinus, aMinus } = frame.footprint
  const spansAtStart = voidSpansAt(frame, 0, openings)
  const spansAtFarEnd = voidSpansAt(frame, frame.length, openings)
  return panels.flatMap((panel) => {
    if (standsOn(panel, [aMinus, aPlus])) return endFacePositions(panel, spansAtStart)
    if (standsOn(panel, [bPlus, bMinus])) return endFacePositions(panel, spansAtFarEnd)
    return panel.positions
  })
}

function verticesOf(positions: number[]): THREE.Vector3[] {
  return Array.from({ length: positions.length / COMPONENTS_PER_VERTEX }, (_, index) =>
    new THREE.Vector3().fromArray(positions, index * COMPONENTS_PER_VERTEX),
  )
}

function coincide(first: THREE.Vector3, second: THREE.Vector3): boolean {
  return first.distanceTo(second) <= LENGTH_TOLERANCE_MM
}

/** The start of a triangle's edge and the shared corners inside that edge, in order along it. */
function cornersAlongEdge(
  from: THREE.Vector3,
  to: THREE.Vector3,
  corners: THREE.Vector3[],
): THREE.Vector3[] {
  const edge = new THREE.Line3(from, to)
  const nearest = new THREE.Vector3()
  const inside = corners.filter(
    (corner) =>
      corner !== from &&
      corner !== to &&
      coincide(edge.closestPointToPoint(corner, true, nearest), corner),
  )
  return [from, ...inside.sort((first, second) => from.distanceTo(first) - from.distanceTo(second))]
}

/** The triangle split around its middle at each shared corner on its edges; nothing without area. */
function splitAtCorners(triangle: THREE.Vector3[], corners: THREE.Vector3[]): THREE.Vector3[] {
  if (new Set(triangle).size < CORNERS_PER_TRIANGLE) return []
  // Only a corner near the triangle can be on an edge, and the distance to an edge is costly.
  const reach = new THREE.Box3().setFromPoints(triangle).expandByScalar(LENGTH_TOLERANCE_MM)
  const near = corners.filter((corner) => reach.containsPoint(corner))
  const ring = triangle.flatMap((from, index) =>
    cornersAlongEdge(from, triangle[(index + 1) % CORNERS_PER_TRIANGLE]!, near),
  )
  if (ring.length === CORNERS_PER_TRIANGLE) return triangle
  const middle = new THREE.Triangle(
    ...(triangle as [THREE.Vector3, THREE.Vector3, THREE.Vector3]),
  ).getMidpoint(new THREE.Vector3())
  return ring.flatMap((corner, index) => [middle, corner, ring[(index + 1) % ring.length]!])
}

/** The sections with a corner of each face wherever another face has one on its edge, so no crack opens. */
function withSharedCorners(sections: GeometrySection[]): GeometrySection[] {
  const corners = distinct(
    sections.flatMap(({ positions }) => verticesOf(positions)),
    coincide,
  )
  return sections.map((section) => {
    const vertices = verticesOf(section.positions).map(
      (vertex) => corners.find((corner) => coincide(corner, vertex))!,
    )
    const split = vertices.flatMap((_, index) =>
      index % CORNERS_PER_TRIANGLE === 0
        ? splitAtCorners(vertices.slice(index, index + CORNERS_PER_TRIANGLE), corners)
        : [],
    )
    return { ...section, positions: split.flatMap((vertex) => vertex.toArray()) }
  })
}

/**
 * The sections of a wall with openings whose top is cut by a roof (ADR-0297): each long face ends at
 * its own top line, which clips the voids. Undefined where no cut reaches the wall.
 */
export function cutOpeningWallSections(
  frame: EdgeFrame,
  wall: WallSceneNode,
  openings: EdgeOpening[],
): GeometrySection[] | undefined {
  const { aPlus, bPlus, bMinus, aMinus } = frame.footprint
  const cut = cutSolidOver([aPlus, bPlus, bMinus, aMinus], frame.height, wall.topCut ?? [])
  if (cut === undefined) return undefined
  const wallId = wall.id.slice(WALL_NODE_PREFIX.length)
  const voids = matchedHoleLoops(frame, openings)
  const left = cut.sides.filter((panel) => standsOn(panel, [aPlus, bPlus]))
  const right = cut.sides.filter((panel) => standsOn(panel, [bMinus, aMinus]))
  const endsAndSteps = cut.sides.filter((panel) => !left.includes(panel) && !right.includes(panel))
  const leftPanels = left.map((panel) => panelLoop(frame, panel))
  const rightPanels = right.map((panel) => panelLoop(frame, panel))
  const leftFace = longFacePositions(frame, [...leftPanels, ...voids], SIDE_INTERIOR)
  const rightFace = longFacePositions(frame, [...rightPanels, ...voids], SIDE_EXTERIOR)
  const sections: GeometrySection[] = [
    wallFaceSection(wallId, 'left', leftFace),
    wallFaceSection(wallId, 'right', rightFace),
    { role: 'top', positions: cut.top },
    { role: 'base', positions: cut.base },
    { role: 'exteriorFace', positions: endAndStepPositions(frame, endsAndSteps, openings) },
    { role: 'reveal', positions: revealPositions(frame, [...leftPanels, ...rightPanels], voids) },
  ]
  return withSharedCorners(sections).filter(({ positions }) => positions.length > 0)
}
