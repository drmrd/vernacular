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
  raisedCover,
  shift,
  wallHeight,
  type DrawnIndoorFace,
  type GraphEdge,
  type PlanarGraph,
  type Point,
  type WallFootprint,
  type WallSceneNode,
} from '../../core'
import type { MaterialProvider } from '../materials/material-provider'

import { raiseWithOverlay } from './edge-overlay'
import { withIndoorFaces } from './indoor-wall-sections'
import { markOpenStretchSpan } from './wall-span'
import { buildWallSectionMesh, wallPrismSections } from './wall-prism'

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
  /** Without it, no band draws the finish of its room. */
  indoor?: readonly DrawnIndoorFace[]
}

/** The two footprint corners at one end of a band: on the `+normal` (room) side and the other. */
interface EndCorners {
  plus: Point
  minus: Point
}

/**
 * Adds to `group` the bands of host wall over the open stretches of `input.walls` that have a
 * head below the top of the wall: each stands across its stretch from the head height to the
 * top of the wall, carries the wall's id, and records its stretch as an open one so the
 * near-wall fade gives it to a run beside it. Each end of a band follows the miter of the host
 * piece it meets, so the band and that piece share no face. Where a roof cuts the wall, the band
 * ends at the cut (ADR-0297).
 */
export function addHeadBands(group: THREE.Group, input: HeadBandInput): void {
  for (const wall of input.walls) {
    for (const { from, to, headHeight } of wall.openStretches ?? []) {
      // A head at or above the top of the wall leaves no band.
      if (headHeight !== undefined && headHeight < wallHeight(wall)) {
        addUnlessCutAway(group, headBand(wall, { from, to, headHeight }, input))
      }
    }
  }
}

/** Adds the band to `group`, unless a roof cuts its wall down to the head and leaves it no face. */
function addUnlessCutAway(group: THREE.Group, band: THREE.Mesh): void {
  if (band.geometry.getAttribute('position').count > 0) group.add(band)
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
    // The band stands at the head, so its cut is measured from there, not from the floor.
    topCut: raisedCover(wall.topCut ?? [], -headHeight),
  }
  const plain = wallPrismSections(band, bandFootprint(wall, band, input))
  const sections = withIndoorFaces(plain, { host: wall, path: band.path }, input.indoor)
  const mesh = buildWallSectionMesh(band, sections, input.materials)
  raiseWithOverlay(mesh, headHeight)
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

/** The end of one host piece: its graph edge, its mitered footprint, and which end it is. */
interface PieceEnd {
  edge: GraphEdge
  footprint: WallFootprint
  end: 'a' | 'b'
}

/**
 * The corners of the host piece of `wall` that ends at `point`, sorted to the sides of the wall,
 * or the square corners at the construction-profile thickness when no piece of the wall ends
 * there.
 */
function endCorners(wall: WallSceneNode, point: Point, input: HeadBandInput): EndCorners {
  const normal = leftNormal(pathStart(wall.path), pathEnd(wall.path))
  const piece = hostPieceEndAt(wall, point, input)
  if (piece === null) {
    const half = effectiveWallThickness(wall) / 2
    return { plus: shift(point, normal, half), minus: shift(point, normal, -half) }
  }
  const { edge, footprint, end } = piece
  const corners =
    end === 'a'
      ? { plus: footprint.aPlus, minus: footprint.aMinus }
      : { plus: footprint.bPlus, minus: footprint.bMinus }
  const { vertices } = input.graph
  const edgeNormal = leftNormal(vertices[edge.a] as Point, vertices[edge.b] as Point)
  return dot(edgeNormal, normal) > 0 ? corners : { plus: corners.minus, minus: corners.plus }
}

/** The end at `point` of a host piece of `wall`, or null when no piece of the wall ends there. */
function hostPieceEndAt(wall: WallSceneNode, point: Point, input: HeadBandInput): PieceEnd | null {
  const modelId = wall.id.slice(WALL_NODE_PREFIX.length)
  for (const [index, edge] of input.graph.edges.entries()) {
    const end = edge.wallId === modelId ? endAt(input.graph, edge, point) : null
    const footprint = input.footprints[index]
    if (end !== null && footprint !== undefined) return { edge, footprint, end }
  }
  return null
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
