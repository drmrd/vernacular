import type * as THREE from 'three'

import {
  clipConvexPolygon,
  clipToHalfPlanes,
  dot,
  insideHalfPlanes,
  openingGroundAt,
  openingVoidContour,
  reversed,
  subtract,
  subtractConvexPolygon,
  subtractConvexPolygons,
  unit,
  type JunctionOpeningInput,
  type OpeningGround,
  type OpeningSceneNode,
  type PlanarGraph,
  type Point,
  type WallFaceGap,
} from '../../core'
import type { MaterialProvider } from '../materials/material-provider'

import { omitEdgesAlong, triangleEdges } from './cut-top-edges'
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
import {
  isStanding,
  partsUnderRoof,
  type HeightBand,
  type Solid,
  type SolidCorner,
} from './solid-under-a-roof'
import { voidHoleLoop } from './wall-opening-outline'

/**
 * The void of an opening along one edge of the graph, with the stretch of the edge that it spans.
 */
export interface EdgeVoid extends Readonly<WallFaceGap> {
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
  /** The height of the wall of each edge, in the order of the graph. */
  readonly heightsByEdge: readonly number[]
  readonly materials: MaterialProvider
}

/** A convex piece of the ground, with the voids that stand over all of it. */
interface GroundPiece {
  readonly ground: Point[]
  readonly voids: readonly EdgeVoid[]
}

/** What stands of a fill within a band of heights. */
interface BandOfFill {
  readonly band: HeightBand
  readonly pieces: readonly GroundPiece[]
  /** The other walls of the junction where they stand inside an opening. */
  readonly held: readonly Solid[]
}

/** The gap of an edge whose wall ends below a band. It is cut to the length of the edge. */
const WHOLE_EDGE: Readonly<WallFaceGap> = { from: 0, to: Number.POSITIVE_INFINITY }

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
        const loop = voidHoleLoop(openingVoidContour(opening), position)
        return { start, along, loop, ...stretchOf(loop) }
      })
  })
}

/**
 * Builds the mesh of one junction fill up to `height`. Over the ground of an opening beside the
 * junction it stands only below the sill and above the head (ADR-0331, decision 8). The walls beside
 * an opening differ by height, so each band between two sills, heads, or wall tops is built alone.
 * Where a roof cuts the walls that meet there, it ends at the cut as they do (ADR-0297).
 */
export function buildJunctionFillBesideOpenings(
  input: JunctionFillInput,
  height: number,
): THREE.Mesh {
  const { fill, materials } = input
  const bands = bandsBesideOpenings(input, height).map((band) => fillWithin(input, band))
  if (bands.every(({ pieces, held }) => held.length === 0 && pieces.every(isWhole))) {
    return buildJunctionFill(fill, height, materials)
  }
  const solids = bands.flatMap(({ band, pieces, held }) => [
    ...pieces.flatMap((piece) => solidsOver(piece, band)),
    ...held,
  ])
  const parts = solids.flatMap((solid) => partsUnderRoof(solid, height, fill.topCut ?? []))
  const sections = solidSections(parts.map(({ solid }) => solid))
  const mesh = junctionFillMesh(fill, sections, materials)
  const atRoof = parts.filter(({ endsAtRoof }) => endsAtRoof).map(({ solid }) => solid)
  omitEdgesAlong(mesh, sections, triangleEdges([topSection(atRoof)]))
  return mesh
}

function isWhole({ voids }: GroundPiece): boolean {
  return voids.length === 0
}

function stretchOf(loop: readonly Point[]): WallFaceGap {
  const stations = loop.map((point) => point.x)
  return { from: Math.min(...stations), to: Math.max(...stations) }
}

/** The grounds of the openings beside a fill, each with its void, for the given gaps. */
function voidGrounds(
  input: JunctionFillInput,
  gapsByEdge: JunctionOpeningInput['gapsByEdge'],
): (OpeningGround & { readonly opening: EdgeVoid })[] {
  return openingGroundAt({ ...input, gapsByEdge }).flatMap((ground) => {
    const opening = input.voidsByEdge[ground.edgeIndex]?.[ground.gapIndex]
    return opening === undefined ? [] : [{ ...ground, opening }]
  })
}

/**
 * The heights from the floor to `height`, split at the corners of the openings beside the fill and at
 * the tops of its walls. There are none where no opening is near.
 */
function bandsBesideOpenings(input: JunctionFillInput, height: number): HeightBand[] {
  const grounds = voidGrounds(input, input.voidsByEdge)
  if (grounds.length === 0) return []
  const whole = { bottom: 0, top: height }
  const levels = [
    ...input.fill.edgeIndexes.map((edgeIndex) => input.heightsByEdge[edgeIndex] as number),
    ...grounds.flatMap(({ opening }) => opening.loop.map((corner) => corner.y)),
  ].map((level) => heightWithin(whole, level))
  const ordered = [0, ...levels, height].sort((first, second) => first - second)
  return ordered
    .slice(1)
    .map((top, index) => ({ bottom: ordered[index] as number, top }))
    .filter(isStanding)
}

/**
 * The gaps of each edge at the heights of a band. An opening outside the band keeps its place in the
 * list with no length, and a wall that ends below the band is one gap after its openings. The other
 * edges of the floor have no gaps, because nothing reads them.
 */
function gapsWithin(
  { fill, voidsByEdge, heightsByEdge }: JunctionFillInput,
  band: HeightBand,
): WallFaceGap[][] {
  const middle = (band.bottom + band.top) / 2
  return voidsByEdge.map((voids, edgeIndex) => {
    if (!fill.edgeIndexes.includes(edgeIndex)) return []
    const gaps = voids.map((opening) => gapWithin(opening, band))
    return (heightsByEdge[edgeIndex] as number) < middle ? [...gaps, WHOLE_EDGE] : gaps
  })
}

/** The widest stretch of a void within a band: a curved head is narrower than its opening. */
function gapWithin({ loop, from }: EdgeVoid, { bottom, top }: HeightBand): WallFaceGap {
  const up = { x: 0, y: 1 }
  const open = clipToHalfPlanes(loop, [
    { normal: up, offset: bottom },
    reversed({ normal: up, offset: top }),
  ])
  return open.length === 0 ? { from, to: from } : stretchOf(open)
}

function fillWithin(input: JunctionFillInput, band: HeightBand): BandOfFill {
  const grounds = voidGrounds(input, gapsWithin(input, band))
  const clear = grounds.flatMap(({ parts, opening }) =>
    parts.map((ground) => ({ ground, voids: [opening] })),
  )
  const allClear = clear.map(({ ground }) => ground)
  const held = grounds.flatMap(({ heldByOthers, opening }) =>
    heldByOthers
      .flatMap((piece) => subtractConvexPolygons(piece, allClear))
      .flatMap((piece) => solidsInVoid(piece, opening, band)),
  )
  return { band, pieces: groundPieces(input.fill.polygon, clear), held }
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
  const shared = clipToHalfPlanes(piece.ground, insideHalfPlanes(clear.ground))
  if (shared.length === 0) return [piece]
  return [
    ...subtractConvexPolygon(piece.ground, clear.ground).map((ground) => ({ ...piece, ground })),
    { ground: shared, voids: [...piece.voids, ...clear.voids] },
  ]
}

function cornerAfter<Corner>(ring: readonly Corner[], index: number): Corner {
  return ring[(index + 1) % ring.length] as Corner
}

/** What stands over a piece of the ground, within a band and outside its voids. */
function solidsOver({ ground, voids }: GroundPiece, band: HeightBand): Solid[] {
  const strips = voids.reduce(
    (pieces, opening) => pieces.flatMap((piece) => stripsUnder(piece, opening)),
    [ground],
  )
  return strips.flatMap((strip) =>
    voids.reduce<Solid[]>(
      (solids, opening) => solids.flatMap((solid) => outsideVoid(solid, opening)),
      [solidWithin(strip, band)],
    ),
  )
}

/** What fills a void over a piece of the ground: the wall of the opening stands below and above it. */
function solidsInVoid(ground: Point[], opening: EdgeVoid, band: HeightBand): Solid[] {
  return stripsUnder(ground, opening).map((strip) => {
    const { sills, heads } = voidHeights(strip, opening)
    return solidWithin(strip, band).map((corner, index) => ({
      ...corner,
      bottom: heightWithin(corner, sills[index] as number),
      top: heightWithin(corner, heads[index] as number),
    }))
  })
}

function solidWithin(ground: readonly Point[], { bottom, top }: HeightBand): Solid {
  return ground.map((plan) => ({ plan, bottom, top }))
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
  return [below, above].filter((part) => part.some(isStanding))
}

function heightWithin({ bottom, top }: HeightBand, height: number): number {
  return Math.min(Math.max(height, bottom), top)
}

/** Cuts a piece of the ground at the corners of a void, so the head is straight over each strip. */
function stripsUnder(ground: Point[], { start, along, loop }: EdgeVoid): Point[][] {
  return loop.reduce(
    (pieces, { x: station }) => {
      const ahead = { normal: along, offset: dot(start, along) + station }
      const behind = reversed(ahead)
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

function facingUp(solid: Solid, level: 'bottom' | 'top'): number[] {
  return fanPositions(solid.map((corner) => ({ ...corner.plan, height: corner[level] })))
}

function topSection(solids: readonly Solid[]): GeometrySection {
  return { role: 'top', positions: solids.flatMap((solid) => facingUp(solid, 'top')) }
}

/** The faces of the solids, in the order of the sections of a plain fill. */
function solidSections(solids: readonly Solid[]): GeometrySection[] {
  return [
    topSection(solids),
    {
      role: 'base',
      positions: solids.flatMap((solid) => reversedVertexOrder(facingUp(solid, 'bottom'))),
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
