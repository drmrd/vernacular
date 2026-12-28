import type * as THREE from 'three'

import {
  WALL_BOUNDARY_MATCH_MM,
  clipConvexPolygon,
  dot,
  halfPlaneLeftOf,
  openingGroundAt,
  openingVoidContour,
  subtract,
  subtractConvexPolygon,
  subtractConvexPolygons,
  unit,
  type JunctionOpeningInput,
  type OpeningGround,
  type OpeningSceneNode,
  type PlanarGraph,
  type Point,
} from '../../core'
import type { MaterialProvider } from '../materials/material-provider'

import {
  fanPositions,
  quadPositions,
  reversedVertexOrder,
  type FaceCorner,
  type GeometrySection,
} from './geometry-utils'
import {
  buildJunctionFill,
  capTriangles,
  junctionFillMesh,
  type CutJunctionFill,
} from './junction-fill-builder'
import { voidHoleLoop } from './wall-opening-outline'

/** The void of an opening along one edge of the graph. */
export interface EdgeVoid {
  /** The `a` end of the edge. */
  readonly start: Point
  readonly along: Point
  /** The outline of the void: the distance along the edge from its `a` end, by height. */
  readonly loop: readonly THREE.Vector2[]
}

/** One fill of a floor, with the walls and the voids beside it. */
export interface JunctionFillInput extends Omit<JunctionOpeningInput, 'gapsByEdge' | 'fill'> {
  readonly fill: CutJunctionFill
  /** The voids of each edge, in the order of the graph. */
  readonly voidsByEdge: readonly (readonly EdgeVoid[])[]
  readonly materials: MaterialProvider
}

/** A convex piece of the ground, with the voids that stand over all of it. */
interface GroundPiece {
  readonly ground: Point[]
  readonly voids: readonly EdgeVoid[]
}

/** A corner of the ground with the heights between which the solid stands there. */
interface SolidCorner {
  readonly plan: Point
  readonly bottom: number
  readonly top: number
}

/** A solid with upright sides on a convex, counterclockwise piece of the ground. */
type Solid = readonly SolidCorner[]

/**
 * The voids of the openings that each edge carries, in the order of the graph. A wall that is split
 * at a junction lists its openings on each of its edges, because one can reach past the junction.
 */
export function voidsByEdge(
  graph: PlanarGraph,
  openingsByWall: ReadonlyMap<string, OpeningSceneNode[]>,
): EdgeVoid[][] {
  return graph.edges.map((edge) => {
    const start = graph.vertices[edge.a] as Point
    const along = unit(subtract(graph.vertices[edge.b] as Point, start))
    return [edge.wallId, ...(edge.covers ?? [])]
      .flatMap((wallId) => openingsByWall.get(wallId) ?? [])
      .map((opening) => {
        const position = dot(subtract(opening.center, start), along)
        return { start, along, loop: voidHoleLoop(openingVoidContour(opening), position) }
      })
  })
}

/**
 * Builds the mesh of one junction fill up to `height`. Over the ground of an opening beside the
 * junction it stands only below the sill and above the head (ADR-0331, decision 8).
 */
export function buildJunctionFillBesideOpenings(
  input: JunctionFillInput,
  height: number,
): THREE.Mesh {
  const { fill, materials } = input
  const gapsByEdge = input.voidsByEdge.map((voids) => voids.map(spanOf))
  const grounds = openingGroundAt({ ...input, gapsByEdge })
  const voidOver = ({ edgeIndex, gapIndex }: OpeningGround): EdgeVoid =>
    input.voidsByEdge[edgeIndex]?.[gapIndex] as EdgeVoid
  const clear = grounds.flatMap((ground) =>
    ground.parts.map((part) => ({ ground: part, voids: [voidOver(ground)] })),
  )
  const allClear = clear.map(({ ground }) => ground)
  const held = grounds.flatMap((ground) =>
    ground.heldByOthers
      .flatMap((piece) => subtractConvexPolygons(piece, allClear))
      .flatMap((piece) => solidsInVoid(piece, voidOver(ground), height)),
  )
  const pieces = groundPieces(fill.polygon, clear)
  if (held.length === 0 && pieces.every(({ voids }) => voids.length === 0)) {
    return buildJunctionFill(fill, height, materials)
  }
  const standing = pieces.flatMap((piece) => solidsOver(piece, height))
  return junctionFillMesh(fill, solidSections([...standing, ...held]), materials)
}

function spanOf({ loop }: EdgeVoid): { from: number; to: number } {
  const stations = loop.map((point) => point.x)
  return { from: Math.min(...stations), to: Math.max(...stations) }
}

/** The ground of a fill, split where the clear ground of an opening begins. */
function groundPieces(polygon: Point[], clear: readonly GroundPiece[]): GroundPiece[] {
  const whole = capTriangles(polygon).map((triangle) => ({
    ground: triangle.map((index) => polygon[index] as Point),
    voids: [],
  }))
  return clear.reduce<GroundPiece[]>(
    (pieces, part) => pieces.flatMap((piece) => splitAt(piece, part)),
    whole,
  )
}

function splitAt(piece: GroundPiece, clear: GroundPiece): GroundPiece[] {
  const shared = clear.ground.reduce(
    (region, corner, index) =>
      clipConvexPolygon(region, halfPlaneLeftOf(corner, cornerAfter(clear.ground, index))),
    piece.ground,
  )
  if (shared.length === 0) return [piece]
  return [
    ...subtractConvexPolygon(piece.ground, clear.ground).map((ground) => ({ ...piece, ground })),
    { ground: shared, voids: [...piece.voids, ...clear.voids] },
  ]
}

function cornerAfter<Corner>(ring: readonly Corner[], index: number): Corner {
  return ring[(index + 1) % ring.length] as Corner
}

/** What stands over a piece of the ground, up to `height` and outside its voids. */
function solidsOver({ ground, voids }: GroundPiece, height: number): Solid[] {
  const strips = voids.reduce(
    (pieces, opening) => pieces.flatMap((piece) => stripsUnder(piece, opening)),
    [ground],
  )
  return strips.flatMap((strip) =>
    voids.reduce<Solid[]>(
      (solids, opening) => solids.flatMap((solid) => outsideVoid(solid, opening)),
      [solidUpTo(strip, height)],
    ),
  )
}

/** What fills a void over a piece of the ground: the wall of the opening stands below and above it. */
function solidsInVoid(ground: Point[], opening: EdgeVoid, height: number): Solid[] {
  return stripsUnder(ground, opening).map((strip) => {
    const { sills, heads } = voidHeights(strip, opening)
    return solidUpTo(strip, height).map((corner, index) => ({
      ...corner,
      bottom: heightWithin(corner, sills[index] as number),
      top: heightWithin(corner, heads[index] as number),
    }))
  })
}

function solidUpTo(ground: readonly Point[], height: number): Solid {
  return ground.map((plan) => ({ plan, bottom: 0, top: height }))
}

/** The parts of a solid below the sill and above the head of a void. */
function outsideVoid(solid: Solid, opening: EdgeVoid): Solid[] {
  const { sills, heads } = voidHeights(
    solid.map((corner) => corner.plan),
    opening,
  )
  const below = solid.map((corner, index) => ({
    ...corner,
    top: heightWithin(corner, sills[index] as number),
  }))
  const above = solid.map((corner, index) => ({
    ...corner,
    bottom: heightWithin(corner, heads[index] as number),
  }))
  return [below, above].filter((part) =>
    part.some(({ bottom, top }) => top - bottom > WALL_BOUNDARY_MATCH_MM),
  )
}

function heightWithin({ bottom, top }: SolidCorner, height: number): number {
  return Math.min(Math.max(height, bottom), top)
}

/** Cuts a piece of the ground at the corners of a void, so the head is straight over each strip. */
function stripsUnder(ground: Point[], { start, along, loop }: EdgeVoid): Point[][] {
  return loop.reduce(
    (pieces, { x: station }) => {
      const offset = dot(start, along) + station
      const ahead = { normal: along, offset }
      const behind = { normal: { x: -along.x, y: -along.y }, offset: -offset }
      return pieces
        .flatMap((piece) => [clipConvexPolygon(piece, behind), clipConvexPolygon(piece, ahead)])
        .filter((piece) => piece.length > 0)
    },
    [ground],
  )
}

/** The height of a side of a void, by the distance along its edge. */
type HeightAt = (station: number) => number

/** The height of the sill and of the head of a void at each corner of a strip. */
function voidHeights(
  strip: readonly Point[],
  { start, along, loop }: EdgeVoid,
): { sills: number[]; heads: number[] } {
  const stations = strip.map((corner) => dot(subtract(corner, start), along))
  const middle = stations.reduce((sum, station) => sum + station, 0) / stations.length
  const [sill, head] = loop
    .map((from, index) => ({ from, to: cornerAfter(loop, index) }))
    .filter(({ from, to }) => (from.x - middle) * (to.x - middle) < 0)
    .map(({ from, to }) => {
      const slope = (to.y - from.y) / (to.x - from.x)
      return (station: number) => from.y + slope * (station - from.x)
    })
    .sort((first, second) => first(middle) - second(middle)) as [HeightAt, HeightAt]
  return { sills: stations.map(sill), heads: stations.map(head) }
}

/** The faces of the solids, in the order of the sections of a plain fill. */
function solidSections(solids: readonly Solid[]): GeometrySection[] {
  const facingUp = (level: 'bottom' | 'top') => (solid: Solid) =>
    fanPositions(solid.map((corner) => ({ ...corner.plan, height: corner[level] })))
  return [
    { role: 'top', positions: solids.flatMap(facingUp('top')) },
    {
      role: 'base',
      positions: solids.flatMap((solid) => reversedVertexOrder(facingUp('bottom')(solid))),
    },
    { role: 'junction', positions: solids.flatMap(sidePositions) },
  ]
}

function sidePositions(solid: Solid): number[] {
  const at = ({ plan, ...heights }: SolidCorner, level: 'bottom' | 'top'): FaceCorner => ({
    plan,
    height: heights[level],
  })
  return solid.flatMap((from, index) => {
    const to = cornerAfter(solid, index)
    return quadPositions([at(from, 'bottom'), at(to, 'bottom'), at(to, 'top'), at(from, 'top')])
  })
}
