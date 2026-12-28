import * as THREE from 'three'

import { WALL_BOUNDARY_MATCH_MM, openingVoidContour, type Contour } from '../../core'

import { tessellateContourLoop } from './contour-tessellation'
import type { Triangle } from './geometry-utils'
import {
  aperturesIntersect,
  contourSegments,
  wallOutsideApertures,
  type ElevationSegment,
} from './wall-aperture-union'
import { clipAtRunEnd } from './wall-opening-clip'
import type { EdgeOpening } from './wall-opening-runs'

/** The size of a wall's elevation: its length along the edge by its height. */
interface WallElevation {
  length: number
  height: number
}

/**
 * The void hole loop in the edge-local `(u, v)` frame: the contour flattened to a
 * point loop (arc heads sampled into short chords by {@link tessellateContourLoop}),
 * with the contour-local `x` shifted to the opening's distance along the edge. A
 * straight (all-line) contour yields its four corners unchanged.
 */
export function voidHoleLoop(contour: Contour, positionAlongEdge: number): THREE.Vector2[] {
  return tessellateContourLoop(contour).map(
    (point) => new THREE.Vector2(positionAlongEdge + point.x, point.y),
  )
}

/** The outer elevation rectangle's corners, `[base, baseEnd, topEnd, top]`. */
type ElevationCorners = [THREE.Vector2, THREE.Vector2, THREE.Vector2, THREE.Vector2]

/** The outer elevation rectangle `[0, length] x [0, height]` in edge-local space. */
export function outlineRectangle(frame: WallElevation): ElevationCorners {
  return [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(frame.length, 0),
    new THREE.Vector2(frame.length, frame.height),
    new THREE.Vector2(0, frame.height),
  ]
}

/**
 * A triangulated elevation outline: the point list and the triangle index triples
 * into it. `reveals` holds the edges of the cut, and may hold edges on the wall's
 * own outline too. `topSegments` holds the stretches of the top line where the wall
 * is solid up to its top.
 */
export interface TriangulatedOutline {
  points: THREE.Vector2[]
  triangles: Triangle[]
  reveals: ElevationSegment[]
  topSegments: ElevationSegment[]
  clippedEnds: Set<number>
}

/** The first of `lines` that `value` matches, or `value` itself where it matches none. */
function matchedToLine(value: number, lines: number[]): number {
  return lines.find((line) => Math.abs(value - line) < WALL_BOUNDARY_MATCH_MM) ?? value
}

/**
 * The hole loop of each opening. A point that matches the top line or an end of the wall,
 * or a jamb of an earlier hole, lies exactly on it: along a turned wall the two differ by
 * rounding, which would leave a sliver of wall between them.
 */
export function matchedHoleLoops(frame: WallElevation, openings: EdgeOpening[]): THREE.Vector2[][] {
  const holeLoops: THREE.Vector2[][] = []
  for (const { opening, positionAlongEdge, clippedEnds } of openings) {
    const uprights = [0, frame.length, ...holeLoops.flat().map((point) => point.x)]
    const loop = voidHoleLoop(openingVoidContour(opening), positionAlongEdge).map(
      (point) =>
        new THREE.Vector2(matchedToLine(point.x, uprights), matchedToLine(point.y, [frame.height])),
    )
    holeLoops.push(clippedEnds.reduce(clipAtRunEnd, loop))
  }
  return holeLoops
}

/**
 * Whether a hole meets another one, the top line, or an end of the wall. `triangulateShape`
 * cannot cut the first two, and at an end its triangles can fold over once the miter moves
 * the points there.
 */
function needsApertureUnion(frame: WallElevation, holeLoops: THREE.Vector2[][]): boolean {
  const ends = [0, frame.length]
  return holeLoops.some(
    (loop, index) =>
      loop.some((point) => point.y >= frame.height || ends.includes(point.x)) ||
      holeLoops.slice(index + 1).some((other) => aperturesIntersect(loop, other)),
  )
}

/** Triangulates the wall's elevation outline with each opening's void cut as a hole. */
export function triangulatedWallOutline(
  frame: WallElevation,
  openings: EdgeOpening[],
): TriangulatedOutline {
  const outline = outlineRectangle(frame)
  const clippedEnds = new Set(openings.flatMap((entry) => entry.clippedEnds))
  const holeLoops = matchedHoleLoops(frame, openings)
  if (needsApertureUnion(frame, holeLoops)) {
    const solid = wallOutsideApertures(outline, holeLoops)
    const topSegments = solid.reveals.filter((ends) =>
      ends.every((point) => point.y === frame.height),
    )
    return { ...solid, topSegments, clippedEnds }
  }
  const [, , topEnd, top] = outline
  return {
    points: [...outline, ...holeLoops.flat()],
    triangles: THREE.ShapeUtils.triangulateShape(outline, holeLoops) as Triangle[],
    reveals: holeLoops.flatMap(contourSegments),
    topSegments: [[topEnd, top]],
    clippedEnds,
  }
}
