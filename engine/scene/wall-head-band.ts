import type * as THREE from 'three'

import {
  DEFAULT_JUNCTION_TOLERANCE_MM,
  WALL_NODE_PREFIX,
  distance,
  dot,
  effectiveWallThickness,
  leftNormal,
  linePath,
  pathEnd,
  pathStart,
  pointAlong,
  shift,
  wallHeight,
  type GraphEdge,
  type PlanarGraph,
  type Point,
  type WallFootprint,
  type WallSceneNode,
} from '../../core'
import type { MaterialProvider } from '../materials/material-provider'

import { markOpenStretchSpan } from './wall-span'
import { buildWallPrism } from './wall-prism'

/** A stretch of a wall in millimeters from its start, with the height of its head above the floor. */
interface HeadedStretch {
  from: number
  to: number
  headHeight: number
}

/** A floor's wall graph with the mitered footprint of each of its edges, in edge order. */
export interface HeadBandInput {
  graph: PlanarGraph
  footprints: readonly WallFootprint[]
  walls: readonly WallSceneNode[]
  materials: MaterialProvider
}

/** The two footprint corners at one end of a band: on the `+normal` (room) side and the other. */
interface EndCorners {
  plus: Point
  minus: Point
}

/**
 * Adds to `group` the bands of host wall over the open stretches of `input.walls` that have a
 * head: each stands across its stretch from the head height to the top of the wall, carries the
 * wall's id, and records its stretch as an open one so the near-wall fade gives it to a run
 * beside it. Each end of a band follows the miter of the host piece it meets, so the band and
 * that piece share no face.
 */
export function addHeadBands(group: THREE.Group, input: HeadBandInput): void {
  for (const wall of input.walls) {
    for (const { from, to, headHeight } of wall.openStretches ?? []) {
      if (headHeight !== undefined) group.add(headBand(wall, { from, to, headHeight }, input))
    }
  }
}

function headBand(
  wall: WallSceneNode,
  { from, to, headHeight }: HeadedStretch,
  input: HeadBandInput,
): THREE.Mesh {
  const band: WallSceneNode = {
    ...wall,
    path: linePath(pointAlong(wall.path, from), pointAlong(wall.path, to)),
    height: wallHeight(wall) - headHeight,
  }
  const mesh = buildWallPrism(band, bandFootprint(wall, band, input), input.materials)
  mesh.geometry.translate(0, headHeight, 0)
  markOpenStretchSpan(mesh, pathStart(wall.path), {
    start: pathStart(band.path),
    end: pathEnd(band.path),
  })
  return mesh
}

/** The footprint of `band`: at each end, the corners of the host piece it meets there. */
function bandFootprint(
  wall: WallSceneNode,
  band: WallSceneNode,
  input: HeadBandInput,
): WallFootprint {
  const start = endCorners(wall, pathStart(band.path), input)
  const end = endCorners(wall, pathEnd(band.path), input)
  return { aPlus: start.plus, aMinus: start.minus, bPlus: end.plus, bMinus: end.minus }
}

/**
 * The corners of the host piece of `wall` that ends at `point`, sorted to the sides of the wall,
 * or the square corners at the construction-profile thickness when no piece of the wall ends
 * there.
 */
function endCorners(wall: WallSceneNode, point: Point, input: HeadBandInput): EndCorners {
  const normal = leftNormal(pathStart(wall.path), pathEnd(wall.path))
  const modelId = wall.id.slice(WALL_NODE_PREFIX.length)
  const { graph, footprints } = input
  const index = graph.edges.findIndex(
    (edge) => edge.wallId === modelId && endAt(graph, edge, point) !== null,
  )
  const edge = graph.edges[index]
  const footprint = footprints[index]
  if (edge === undefined || footprint === undefined) {
    const half = effectiveWallThickness(wall) / 2
    return { plus: shift(point, normal, half), minus: shift(point, normal, -half) }
  }
  const atA = endAt(graph, edge, point) === 'a'
  const corners = atA
    ? { plus: footprint.aPlus, minus: footprint.aMinus }
    : { plus: footprint.bPlus, minus: footprint.bMinus }
  const edgeNormal = leftNormal(graph.vertices[edge.a] as Point, graph.vertices[edge.b] as Point)
  return dot(edgeNormal, normal) > 0 ? corners : { plus: corners.minus, minus: corners.plus }
}

/** Which end of `edge` lies at `point`, or null for neither. */
function endAt(graph: PlanarGraph, { a, b }: GraphEdge, point: Point): 'a' | 'b' | null {
  const near = (vertex: number) => {
    const at = graph.vertices[vertex]
    return at !== undefined && distance(at, point) < DEFAULT_JUNCTION_TOLERANCE_MM
  }
  if (near(a)) return 'a'
  return near(b) ? 'b' : null
}
