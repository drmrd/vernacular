import * as THREE from 'three'

import {
  WALL_BOUNDARY_MATCH_MM,
  WALL_NODE_PREFIX,
  distance,
  dot,
  effectiveWallThickness,
  isPointFootprint,
  linePath,
  pathEnd,
  pathStart,
  subtract,
  wallHeight,
  wallJunctions,
  type DrawnIndoorFace,
  type GraphEdge,
  type JunctionFill,
  type JunctionOpeningInput,
  type OpeningSceneNode,
  type PlanarGraph,
  type Point,
  type WallFaceCovers,
  type WallFootprint,
  type WallSceneNode,
} from '../../core'
import type { MaterialProvider } from '../materials/material-provider'

import { reverseTriangleWinding, type GeometrySection } from './geometry-utils'
import { withIndoorFaces } from './indoor-wall-sections'
import { buildJunctionFillBesideOpenings, voidsByEdge } from './junction-fill-openings'
import { withOutdoorFaces, type OutdoorWalls } from './outdoor-wall-sections'
import { withFinishRegions } from './region-wall-sections'
import { buildWallSectionMesh, wallFaceSection, wallPrismSections } from './wall-prism'
import type { ElevationSegment } from './wall-aperture-union'
import { standingEndSegments } from './wall-opening-clip'
import {
  outlineRectangle,
  triangulatedWallOutline,
  type TriangulatedOutline,
} from './wall-opening-outline'
import {
  SIDE_EXTERIOR,
  SIDE_INTERIOR,
  cutOpeningWallSections,
  thicknessQuadAlong,
  toWorld,
  type EdgeFrame,
} from './wall-opening-cut-top'
import { openingsByEdge, type EdgeOpening } from './wall-opening-runs'
import { addHeadBands } from './wall-head-band'
import { markWallSpan } from './wall-span'
import { buildFloorWallGraph, groupOpeningsByHostWall } from './wall-scene-helpers'

/** Inputs for building a floor's walls from its planar graph. */
export interface WallBuildInput {
  graph: PlanarGraph
  walls: WallSceneNode[]
  openingsByWall: Map<string, OpeningSceneNode[]>
  materials: MaterialProvider
  /** Without it, no face draws the cladding of its story. */
  outdoor?: OutdoorWalls
  /** Without it, no face draws the finish of its room. */
  indoor?: readonly DrawnIndoorFace[]
  /** Without it, no face draws a finish region. */
  regions?: readonly WallFaceCovers[]
}

/**
 * Builds the wall meshes for one floor from its planar graph. Each graph edge is
 * a wall segment: a split wall (one {@link WallSceneNode} spanning several edges)
 * yields one mesh per edge, all carrying the wall node's entity id. An edge with
 * no openings takes the solid prism path; an edge that hosts one or more openings
 * takes the profile path, cutting each opening's void out of the long faces. An edge
 * that is buried in other walls, or a short piece that draws nothing, has a footprint of one
 * point and takes the solid path, because the profile path would draw it at the full thickness
 * of its wall.
 */
export function buildWalls(input: WallBuildInput): THREE.Group {
  const group = new THREE.Group()
  const wallsByModelId = indexWallsByModelId(input.walls)
  const thicknessByEdge = input.graph.edges.map((edge) => {
    const node = wallsByModelId.get(edge.wallId)
    return node === undefined ? 0 : effectiveWallThickness(node)
  })
  const { footprints, fills, endFootprints } = wallJunctions(input.graph, thicknessByEdge)
  const cuts = openingsByEdge(input.graph, input.openingsByWall)
  input.graph.edges.forEach((edge, index) => {
    const host = wallsByModelId.get(edge.wallId)
    const node = edgeWallNode(edge, input.graph.vertices, host)
    if (host === undefined || node === null) return
    const openings = cuts.get(edge) ?? []
    const footprint = footprints[index] as WallFootprint
    const plain =
      openings.length === 0 || isPointFootprint(footprint)
        ? wallPrismSections(node, footprint)
        : openingPieceSections({ edge, wall: node, openings, footprint }, input.graph)
    const piece = { host, path: node.path }
    const clad = withOutdoorFaces(plain, piece, input.outdoor)
    const finished = withIndoorFaces(clad, piece, input.indoor)
    const sections = withFinishRegions(finished, piece, input.regions ?? [])
    const mesh = buildWallSectionMesh(node, sections, input.materials)
    markWallSpan(mesh, pathStart(host.path), {
      start: pathStart(piece.path),
      end: pathEnd(piece.path),
    })
    group.add(mesh)
  })
  for (const mesh of buildJunctionFills(
    { ...input, thicknessByEdge, footprints: endFootprints },
    fills,
    wallsByModelId,
  )) {
    group.add(mesh)
  }
  addHeadBands(group, { ...input, footprints: endFootprints })
  return group
}

/** A floor's walls, the openings on that floor, and the materials its walls draw with. */
export interface FloorWallsInput extends Pick<
  WallBuildInput,
  'walls' | 'materials' | 'outdoor' | 'indoor' | 'regions'
> {
  openings: OpeningSceneNode[]
}

/**
 * Builds the wall meshes for one floor straight from its wall and opening nodes, deriving the
 * planar graph and the openings by host wall that {@link buildWalls} reads.
 */
export function buildFloorWalls({ openings, ...input }: FloorWallsInput): THREE.Group {
  const graph = buildFloorWallGraph(input.walls)
  return buildWalls({ ...input, graph, openingsByWall: groupOpeningsByHostWall(openings) })
}

/**
 * One mesh for each junction fill, rising to the tallest wall incident to its
 * junction, or to the cuts in the tops of those walls where they are lower; a
 * junction where three or more walls meet can have more than one fill. A fill whose
 * incident walls all resolve to no wall node is skipped (no height to rise to).
 */
function buildJunctionFills(
  input: WallBuildInput & Pick<JunctionOpeningInput, 'thicknessByEdge' | 'footprints'>,
  fills: readonly JunctionFill[],
  wallsByModelId: Map<string, WallSceneNode>,
): THREE.Mesh[] {
  const heightsByEdge = input.graph.edges.map((edge) => {
    const node = wallsByModelId.get(edge.wallId)
    return node === undefined ? 0 : wallHeight(node)
  })
  const beside = {
    ...input,
    heightsByEdge,
    voidsByEdge: voidsByEdge(input.graph, input.openingsByWall),
  }
  const meshes: THREE.Mesh[] = []
  for (const fill of fills) {
    const walls = incidentWalls(fill, input.graph, wallsByModelId)
    if (walls.length === 0) continue
    const height = Math.max(...walls.map(wallHeight))
    const topCut = walls.flatMap((wall) => wall.topCut ?? [])
    meshes.push(buildJunctionFillBesideOpenings({ ...beside, fill: { ...fill, topCut } }, height))
  }
  return meshes
}

/** The walls that meet at the junction, each once. */
function incidentWalls(
  fill: JunctionFill,
  graph: PlanarGraph,
  wallsByModelId: Map<string, WallSceneNode>,
): WallSceneNode[] {
  const nodes = fill.edgeIndexes
    .map((edgeIndex) => wallsByModelId.get(graph.edges[edgeIndex]?.wallId ?? ''))
    .filter((node): node is WallSceneNode => node !== undefined)
  return [...new Set(nodes)]
}

/** Indexes wall nodes by their stripped model id (the graph edges' `wallId`). */
function indexWallsByModelId(walls: WallSceneNode[]): Map<string, WallSceneNode> {
  return new Map(walls.map((wall) => [wall.id.slice(WALL_NODE_PREFIX.length), wall]))
}

/**
 * Synthesizes the {@link WallSceneNode} for one graph edge: the host wall node with
 * the edge's segment as its path, so every edge keeps the host's id and element
 * reference and {@link wallPrismSections} takes the prism from the edge's footprint.
 * Returns null when the host wall node or either endpoint is missing (guarding
 * `noUncheckedIndexedAccess`).
 */
function edgeWallNode(
  edge: GraphEdge,
  vertices: PlanarGraph['vertices'],
  wall: WallSceneNode | undefined,
): WallSceneNode | null {
  const a = vertices[edge.a]
  const b = vertices[edge.b]
  if (wall === undefined || a === undefined || b === undefined) return null
  return { ...wall, path: linePath(a, b) }
}

/** Derives the edge-local frame for the edge segment `a -> b` the `target` carries,
 *  reading its height, thickness, and mitered footprint. */
function edgeFrame(a: Point, b: Point, target: OpeningWall): EdgeFrame {
  const length = distance(a, b)
  const along: Point = { x: (b.x - a.x) / length, y: (b.y - a.y) / length }
  return {
    a,
    along,
    normal: { x: -along.y, y: along.x },
    length,
    height: wallHeight(target.wall),
    thickness: effectiveWallThickness(target.wall),
    footprint: target.footprint,
  }
}

/** The named end (`a`/`b`) corner of `footprint` on the requested side. */
function footprintCorner(footprint: WallFootprint, atA: boolean, plusSide: boolean): Point {
  if (atA) return plusSide ? footprint.aPlus : footprint.aMinus
  return plusSide ? footprint.bPlus : footprint.bMinus
}

/**
 * The along distance for an outline point on the `side` face, whose ends are the
 * mitered footprint corners (interior/`+normal` -> `aPlus` and `bPlus`,
 * exterior/`-normal` -> `aMinus` and `bMinus`). A point on an end of the edge goes to
 * the mitered corner of that end; every other point keeps its `u`, up to those corners.
 * A mitered corner sits on the same face line, so only the along distance shifts. The tip of a
 * short piece's triangle lies off that line, and only its along distance is taken.
 *
 * A miter can cut the face back past the points of a curved head next to the end. They
 * stop at the corner, because a point left outside it would fold the face over.
 *
 * A void corner exactly on an end follows the miter too, so a point meant to be on an
 * end must be exactly on it.
 */
function mappedAlong(frame: EdgeFrame, u: number, side: number): number {
  const cornerAlong = (atA: boolean): number =>
    dot(subtract(footprintCorner(frame.footprint, atA, side > 0), frame.a), frame.along)
  const start = cornerAlong(true)
  const end = cornerAlong(false)
  if (u === 0) return start
  if (u === frame.length) return end
  return Math.min(Math.max(u, start), end)
}

/**
 * Maps an edge-local `(u, v)` point onto one wall face: `side` is `+1` for the
 * `+normal` face and `-1` for the `-normal` face, each half the thickness off the
 * centerline. The points follow the mitered ends of the face via
 * {@link mappedAlong}. Every vertex routes through `planToWorld`, sharing the axis map.
 */
function edgeLocalToWorld(frame: EdgeFrame, uv: THREE.Vector2, side: number): THREE.Vector3 {
  return toWorld(frame, new THREE.Vector2(mappedAlong(frame, uv.x, side), uv.y), side)
}

/**
 * World positions for one long face: the triangulated outline-minus-voids placed
 * on `side`. Triangles index into the outline's point list.
 */
function longFacePositions(frame: EdgeFrame, outline: TriangulatedOutline, side: number): number[] {
  const positions: number[] = []
  for (const triangle of outline.triangles) {
    for (const index of triangle) {
      const world = edgeLocalToWorld(frame, outline.points[index] as THREE.Vector2, side)
      positions.push(world.x, world.y, world.z)
    }
  }
  return positions
}

/**
 * World positions for one outer cap quad bridging the interior and exterior faces
 * along the outline edge `from -> to`, wound to face outward.
 */
function outerCapPositions(frame: EdgeFrame, from: THREE.Vector2, to: THREE.Vector2): number[] {
  return thicknessQuadAlong([from, to], (uv, side) => edgeLocalToWorld(frame, uv, side))
}

/** Whether both `(u, v)` values sit within `WALL_BOUNDARY_MATCH_MM` of `target`. */
function bothNear(first: number, second: number, target: number): boolean {
  return [first, second].every((value) => Math.abs(value - target) < WALL_BOUNDARY_MATCH_MM)
}

/**
 * Whether the void edge `from -> to` lies on the wall's outer outline boundary:
 * the base (`v = 0`), the top (`v = height`), or either end (`u = 0`, `u = length`).
 * Such an edge is the cut meeting an outline edge, not a face to line.
 */
function isOuterBoundaryEdge(from: THREE.Vector2, to: THREE.Vector2, frame: EdgeFrame): boolean {
  return (
    bothNear(from.y, to.y, 0) ||
    bothNear(from.y, to.y, frame.height) ||
    bothNear(from.x, to.x, 0) ||
    bothNear(from.x, to.x, frame.length)
  )
}

/**
 * World positions for the reveal faces lining every void: a quad spanning the wall
 * thickness along each void-boundary edge that does not lie on the wall's outer
 * outline (a door's floor edge sits on `v = 0`, so it is skipped). The closing edge
 * from the last corner back to the first lines the loop's final side.
 */
function revealPositions(frame: EdgeFrame, reveals: ElevationSegment[]): number[] {
  return reveals.flatMap(([from, to]) =>
    isOuterBoundaryEdge(from, to, frame) ? [] : outerCapPositions(frame, from, to),
  )
}

/** The profile path's contiguous sections, in a fixed geometry order. The two long
 *  faces carry the wall's paint refs (interior side 'left', exterior side 'right'),
 *  matching the prism path; the caps and reveal carry no ref. */
function openingWallSections(
  frame: EdgeFrame,
  outline: TriangulatedOutline,
  wallId: string,
): GeometrySection[] {
  const [base, baseEnd, topEnd, top] = outlineRectangle(frame)
  // The interior face looks the opposite way from the exterior face, so it takes
  // the reversed outline to wind outward.
  const reversed: TriangulatedOutline = {
    ...outline,
    triangles: reverseTriangleWinding(outline.triangles),
  }
  const sections: GeometrySection[] = [
    wallFaceSection(wallId, 'left', longFacePositions(frame, reversed, SIDE_INTERIOR)),
    wallFaceSection(wallId, 'right', longFacePositions(frame, outline, SIDE_EXTERIOR)),
    {
      role: 'top',
      positions: outline.topSegments.flatMap(([from, to]) => outerCapPositions(frame, from, to)),
    },
    { role: 'base', positions: outerCapPositions(frame, base, baseEnd) },
    // The two vertical end caps (u = 0 and u = length) share the exterior-face
    // material but are a section of their own, separate from the exterior long
    // face above, so both end caps draw in one group.
    {
      role: 'exteriorFace',
      positions: [
        ...standingEndSegments(outline, [top, base]),
        ...standingEndSegments(outline, [baseEnd, topEnd]),
      ].flatMap(([from, to]) => outerCapPositions(frame, from, to)),
    },
  ]
  // Reveal faces line the cut. A degenerate outline with no lined edges adds no
  // section, so the mesh carries no empty reveal material group.
  const reveal = revealPositions(frame, outline.reveals)
  if (reveal.length > 0) sections.push({ role: 'reveal', positions: reveal })
  return sections
}

/** An edge paired with its host wall node, the openings cut into it, and its footprint. */
interface OpeningWall {
  edge: GraphEdge
  wall: WallSceneNode
  openings: EdgeOpening[]
  footprint: WallFootprint
}

/**
 * The sections of an edge that hosts openings: the wall's elevation outline
 * with each opening's void cut from it ({@link triangulatedWallOutline}), drawn as
 * two long faces at plus and minus half the thickness, closed by the outer top,
 * base, and end caps and lined with reveal faces along the cut. Where a roof cuts
 * the wall, its top and its faces end at the cut instead (ADR-0297).
 */
function openingPieceSections(target: OpeningWall, graph: PlanarGraph): GeometrySection[] {
  // buildWalls reaches this only after edgeWallNode validated both endpoints for
  // the same edge, so the vertices are present.
  const a = graph.vertices[target.edge.a] as Point
  const b = graph.vertices[target.edge.b] as Point
  const frame = edgeFrame(a, b, target)
  const wallId = target.wall.id.slice(WALL_NODE_PREFIX.length)
  return (
    cutOpeningWallSections(frame, target.wall, target.openings) ??
    openingWallSections(frame, triangulatedWallOutline(frame, target.openings), wallId)
  )
}
