import { halfPlaneLeftOf } from '../geometry/convex-clip'
import { nextOf } from '../geometry/convex-loop-rules'
import { pointsCoincide } from '../geometry/tolerance'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'
import {
  clipKeyed,
  halfPlaneBelow,
  type KeyedCorner,
  keyedCorner,
  type Labels,
  type RegionLines,
} from './keyed-region-clip'
import {
  type RoofBodyPlane,
  lowestEavePlaneHeightAt,
  outsetHalfPlane,
  roofBodyPlanes,
  type RoofBody,
  type RoofPoint,
  SUPPORTED_SQUARE,
} from './roof-body'
import { type DefinedCorner, sharedCornerByCorner } from './roof-corner-groups'
import { conformedRegions } from './roof-face-conformance'

/** What tells the planes of one body apart. */
interface PlaneKey {
  edgeId?: string | undefined
  tier?: number
}

export interface RoofFace {
  roofId: string
  /** The eave edge of the face's plane; a deck belongs to no edge and leaves it out. */
  edgeId?: string
  /** Set on the level face above a break with no pitch. */
  deck?: true
  /** The count of breaks below the face; a lower face leaves it out. */
  tier?: number
  corners: RoofPoint[]
}

/**
 * Whether two faces, or a face and a plane, of one body are on the same plane: one eave edge and one
 * tier. A deck has no edge, and a body has at most one deck.
 */
export function onSamePlane(first: PlaneKey, second: PlaneKey): boolean {
  return first.edgeId === second.edgeId && first.tier === second.tier
}

/** The face over the eave edge below every break, or undefined where the eave has none. */
export function lowerFaceOf(faces: readonly RoofFace[], edgeId: string): RoofFace | undefined {
  return faces.find((face) => face.edgeId === edgeId && face.tier === undefined)
}

/** Whether the face has an edge from `from` to `to`, in that direction. */
export function hasEdge(face: RoofFace, from: RoofPoint, to: RoofPoint): boolean {
  return face.corners.some((corner, index) => {
    const next = nextOf(face.corners, index, corner)
    return pointsCoincide(corner, from) && pointsCoincide(next, to)
  })
}

const MINIMUM_CORNERS = 3

/** The sides of the supported square, then each outline edge's line moved out by its overhang. */
function regionLines(roof: Roof): RegionLines {
  const squareSides = SUPPORTED_SQUARE.map((corner, index) =>
    halfPlaneLeftOf(corner, SUPPORTED_SQUARE[(index + 1) % SUPPORTED_SQUARE.length] ?? corner),
  )
  const outsetLines = roof.outline.map((edge, index) => outsetHalfPlane(roof, edge, index))
  return {
    footprintLines: [...squareSides, ...outsetLines],
    planes: roofBodyPlanes(roof),
    pointByKey: new Map(),
  }
}

function footprintLine(index: number): Labels {
  return { footprintLines: [index], planes: [] }
}

/** The roof footprint, each corner keyed by the footprint lines that meet there. */
function keyedFootprint(lines: RegionLines): KeyedCorner[] {
  const sideCount = SUPPORTED_SQUARE.length
  const square = SUPPORTED_SQUARE.map((_, index) =>
    keyedCorner(footprintLine((index + sideCount - 1) % sideCount), footprintLine(index), lines),
  )
  return lines.footprintLines
    .slice(sideCount)
    .reduce(
      (footprint, halfPlane, index) =>
        clipKeyed(footprint, { line: footprintLine(sideCount + index), halfPlane }, lines),
      square,
    )
}

/** The part of the footprint where the plane at `planeIndex` is the lowest of all surface planes. */
function lowestRegion(
  lines: RegionLines,
  planeIndex: number,
  footprint: KeyedCorner[],
): KeyedCorner[] {
  const plane = lines.planes[planeIndex]
  if (!plane) return footprint
  return lines.planes.reduce((region, other, otherIndex) => {
    if (otherIndex === planeIndex) return region
    const line = { footprintLines: [], planes: [planeIndex, otherIndex].sort((a, b) => a - b) }
    return clipKeyed(region, { line, halfPlane: halfPlaneBelow(plane, other) }, lines)
  }, footprint)
}

/**
 * Each distinct corner of the regions, with the planes that define it and the plane of every
 * region that has it.
 */
function cornersWithTheirFaces(regions: readonly KeyedCorner[][]): DefinedCorner[] {
  const byPoint = new Map<Point, DefinedCorner>()
  regions.forEach((region, planeIndex) =>
    region.forEach((corner) => {
      const known = byPoint.get(corner.point) ?? corner
      const planes = [...new Set([...known.planes, planeIndex])]
      byPoint.set(corner.point, { ...known, planes })
    }),
  )
  return [...byPoint.values()]
}

/** The polygon on the shared corners with no repeated corner; empty if fewer than three are left. */
function polygonOnSharedCorners(polygon: Point[], shared: Map<Point, Point>): Point[] {
  const snapped = polygon.map((corner) => shared.get(corner) ?? corner)
  const distinct = snapped.filter(
    (corner, index) => corner !== snapped[(index + 1) % snapped.length],
  )
  return distinct.length < MINIMUM_CORNERS ? [] : distinct
}

/** What names the plane of a face: the eave edge and the tier above a break, or the deck. */
function planeNameOf(plane: RoofBodyPlane): Pick<RoofFace, 'edgeId' | 'deck' | 'tier'> {
  if (plane.deck) return { deck: true, tier: plane.tier }
  const tier = plane.tier === undefined ? {} : { tier: plane.tier }
  return { edgeId: plane.edgeId, ...tier }
}

/**
 * One face for each surface plane: the lower face of each eave edge in outline order, then the
 * faces above each break in the same order, or the one face of its deck. Corners run
 * counterclockwise; an empty face is left out, such as a deck above the point where the slopes meet.
 */
export function roofFaces(body: RoofBody): RoofFace[] {
  const lines = regionLines(body.roof)
  const footprint = keyedFootprint(lines)
  const keyedRegions = conformedRegions(
    lines.planes.map((_, index) => lowestRegion(lines, index, footprint)),
  )
  const corners = cornersWithTheirFaces(keyedRegions)
  const shared = sharedCornerByCorner({ body, planes: lines.planes }, corners)
  const regions = keyedRegions.map((region) => region.map((corner) => corner.point))
  // The lowest plane, not the face's own: a corner joined to a near one can sit a hair off the
  // crease, and every face that shares it must give it one height.
  return lines.planes.flatMap((plane, index) => {
    const region = polygonOnSharedCorners(regions[index] ?? [], shared)
    if (region.length === 0) return []
    const corners = region.map((point) => ({
      ...point,
      height: lowestEavePlaneHeightAt(body, lines.planes, point),
    }))
    return [{ roofId: body.roof.id, ...planeNameOf(plane), corners }]
  })
}
