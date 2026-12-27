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
  reverseTriangleWinding,
  thicknessSpanningQuad,
  type FaceCorner,
  type GeometrySection,
  type QuadCorners,
} from './geometry-utils'
import {
  partInside,
  positionsOf,
  prismAlong,
  spaceUnder,
  trianglesOutside,
  verticesOf,
  type Prism,
} from './void-prism'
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
 * The distance of the point along the edge, set to an end of the edge or to a corner of the wall that
 * it misses only by rounding. A void ends exactly there, and a sliver between them would count as wall.
 */
function distanceAlongEdge(frame: EdgeFrame, point: Point): number {
  const { aPlus, bPlus, bMinus, aMinus } = frame.footprint
  const [along, ...corners] = [point, aPlus, bPlus, bMinus, aMinus].map((at) =>
    dot(subtract(at, frame.a), frame.along),
  ) as [number, ...number[]]
  const ends = [0, frame.length, ...corners]
  return ends.find((end) => Math.abs(along - end) <= LENGTH_TOLERANCE_MM) ?? along
}

/**
 * The loop of each void. A void that reaches an end of the edge runs on there to the farther of the
 * two corners of the wall, and the mitered end cuts it off.
 */
function voidLoops(frame: EdgeFrame, openings: EdgeOpening[]): THREE.Vector2[][] {
  const { aPlus, bPlus, bMinus, aMinus } = frame.footprint
  const [start, startAcross, end, endAcross] = [aPlus, aMinus, bPlus, bMinus].map((corner) =>
    distanceAlongEdge(frame, corner),
  ) as [number, number, number, number]
  const runOn = new Map([
    [0, Math.min(start, startAcross)],
    [frame.length, Math.max(end, endAcross)],
  ])
  return matchedHoleLoops(frame, openings).map((loop) =>
    loop.map(({ x, y }) => new THREE.Vector2(runOn.get(x) ?? x, y)),
  )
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

type WorldAt = (uv: THREE.Vector2, side: number) => THREE.Vector3

function cornersAcross([from, to]: ElevationSegment, worldAt: WorldAt): QuadCorners {
  return [
    worldAt(from, SIDE_INTERIOR),
    worldAt(to, SIDE_INTERIOR),
    worldAt(to, SIDE_EXTERIOR),
    worldAt(from, SIDE_EXTERIOR),
  ]
}

/** The quad across the thickness of the wall under the elevation edge `from -> to`. */
export function thicknessQuadAlong(edge: ElevationSegment, worldAt: WorldAt): number[] {
  return thicknessSpanningQuad(cornersAcross(edge, worldAt))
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

function liesOnLoop([from, to]: ElevationSegment, loop: THREE.Vector2[]): boolean {
  const middle = from.clone().lerp(to, 1 / 2)
  return contourSegments(loop).some(
    ([start, end]) => distanceToSegment(middle, start, end) <= LENGTH_TOLERANCE_MM,
  )
}

/** The edges of the voids together with wall beside them, in an elevation that goes on past the wall. */
function voidEdges(voids: THREE.Vector2[][]): ElevationSegment[] {
  const { min, max } = new THREE.Box2().setFromPoints(voids.flat()).expandByScalar(1)
  const elevation = clockwiseRectangle(new THREE.Vector2(min.x, 0), max).reverse()
  const { reveals } = wallOutsideApertures(elevation, voids)
  return reveals.filter((segment) => voids.some((loop) => liesOnLoop(segment, loop)))
}

/** The faces that line the voids, under each part of the top. */
function revealPositions(
  frame: EdgeFrame,
  parts: FaceCorner[][],
  voids: THREE.Vector2[][],
): number[] {
  const quads = voidEdges(voids).map((edge) =>
    cornersAcross(edge, (uv, side) => toWorld(frame, uv, side)),
  )
  return parts
    .map(spaceUnder)
    .flatMap((prism) => quads.flatMap((quad) => positionsOf(partInside(quad, prism))))
}

/** The space of a void, right through the wall. */
function voidPrism(frame: EdgeFrame, loop: THREE.Vector2[]): Prism {
  const [inner, outer] = [SIDE_INTERIOR, SIDE_EXTERIOR].map((side) =>
    loop.map((point) => toWorld(frame, point, side)),
  ) as [THREE.Vector3[], THREE.Vector3[]]
  return prismAlong(inner[0]!.clone().sub(outer[0]!), inner)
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

/** The upright faces at the two ends of the wall and, outside the voids, at the steps in its top. */
function endAndStepPositions(
  frame: EdgeFrame,
  panels: CutSolidSide[],
  openings: EdgeOpening[],
): number[] {
  const prisms = voidLoops(frame, openings).map((loop) => voidPrism(frame, loop))
  const { aPlus, bPlus, bMinus, aMinus } = frame.footprint
  const spansAtStart = voidSpansAt(frame, 0, openings)
  const spansAtFarEnd = voidSpansAt(frame, frame.length, openings)
  return panels.flatMap((panel) => {
    if (standsOn(panel, [aMinus, aPlus])) return endFacePositions(panel, spansAtStart)
    if (standsOn(panel, [bPlus, bMinus])) return endFacePositions(panel, spansAtFarEnd)
    return trianglesOutside(panel.positions, prisms)
  })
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
 * its own top line, which clips the voids, and the top is open where a void passes it. Undefined
 * where no cut reaches the wall.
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
  const voids = voidLoops(frame, openings)
  const prisms = voids.map((loop) => voidPrism(frame, loop))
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
    { role: 'top', positions: trianglesOutside(cut.top, prisms) },
    { role: 'base', positions: cut.base },
    { role: 'exteriorFace', positions: endAndStepPositions(frame, endsAndSteps, openings) },
    { role: 'reveal', positions: revealPositions(frame, cut.parts, voids) },
  ]
  return withSharedCorners(sections).filter(({ positions }) => positions.length > 0)
}
