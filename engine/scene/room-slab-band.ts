import type * as THREE from 'three'

import {
  elementKey,
  leftNormal,
  roomSlabThickness,
  splitEdgesAlong,
  wallElementRef,
  type OutlineWallFace,
  type PlanEdge,
  type Point,
  type Project,
  type RoomSceneNode,
  type SurfaceRef,
} from '../../core'
import type { MaterialProvider } from '../materials/material-provider'

import { omitFromEdgeOverlay } from './edge-overlay'
import type { GeometrySection } from './geometry-utils'
import { outdoorFaceSection } from './outdoor-wall-sections'
import {
  FLOOR_DATUM_Y,
  insetEdge,
  pushWorldPoint,
  slabFootLinePositions,
  slabSidePositions,
} from './room-slab-sides'
import { withWallFaceUv } from './surface-uvs'
import { wallFaceSection } from './wall-prism'
import { buildSectionMesh } from './wall-surface-table'

/** The sides of the band under one wall face, or under none. */
interface BandPart {
  readonly face?: OutlineWallFace
  readonly sides: readonly PlanEdge[]
}

/** The band cut at the ends of the wall faces above it. What no face stands on comes last. */
function partsUnderFaces(
  sides: readonly PlanEdge[],
  faces: readonly OutlineWallFace[],
): BandPart[] {
  const parts: BandPart[] = []
  let rest = sides
  for (const face of faces) {
    const { along, apart } = splitEdgesAlong(rest, [face])
    parts.push({ face, sides: along })
    rest = apart
  }
  return [...parts, { sides: rest }].filter((part) => part.sides.length > 0)
}

/** The parts in one group for each element that stands on them, and one for the parts under none. */
function groupByElement(parts: readonly BandPart[]): BandPart[][] {
  const groups = new Map<string | undefined, BandPart[]>()
  for (const part of parts) {
    const key = part.face && elementKey(wallElementRef(part.face.wallId))
    groups.set(key, [...(groups.get(key) ?? []), part])
  }
  return [...groups.values()]
}

/** What says which finish the outdoor faces of a story draw. */
export interface StoryFinishes {
  /** Without it, every face draws its own surface. */
  readonly paint?: Project['paint']
  /** The finish region that a wall face draws at its lowest edge. Without it, no face draws one. */
  readonly regionAtLowestEdge?: (face: OutlineWallFace) => SurfaceRef | undefined
}

/**
 * A part as the wall face above it draws and is painted, or in the neutral look under none. No room
 * lies on the other side of the face, so it stands outdoors and draws the cladding, or the finish
 * region at the lowest edge of the face.
 */
function bandSection({ face, sides }: BandPart, band: Band): GeometrySection {
  const { thickness, floorId, materials, paint, regionAtLowestEdge } = band
  const positions = slabSidePositions(sides, thickness)
  if (face === undefined) return { role: 'exteriorFace', positions }
  const plain = wallFaceSection(face.wallId, face.side, positions)
  const clad = outdoorFaceSection(plain, { ...face, floorId }, paint)
  const region = regionAtLowestEdge?.(face)
  const section = region === undefined ? clad : { ...clad, ref: region, pickRef: region }
  // The room lies to the left of the stretch, so the way back has the outside on its left.
  return withWallFaceUv(section, leftNormal(face.to, face.from), materials)
}

/** A corner at the precision that a geometry stores. */
function storedCorner({ x, y }: Point): string {
  return `${Math.fround(x)},${Math.fround(y)}`
}

/** The corners where the side faces of the band start and end. */
interface BandCorners {
  readonly starts: ReadonlySet<string>
  readonly ends: ReadonlySet<string>
}

function bandCorners(parts: readonly BandPart[]): BandCorners {
  const faces = parts.flatMap((part) => part.sides).map(insetEdge)
  return {
    starts: new Set(faces.map(({ from }) => storedCorner(from))),
    ends: new Set(faces.map(({ to }) => storedCorner(to))),
  }
}

/**
 * The upright ends of the side faces that go on in the same plane as the next one, each in the
 * direction that the winding of the face runs. Only there do two faces meet: at a corner the inset
 * keeps them apart.
 */
function jointLinePositions(
  sides: readonly PlanEdge[],
  thickness: number,
  { starts, ends }: BandCorners,
): number[] {
  const positions: number[] = []
  for (const { from, to } of sides.map(insetEdge)) {
    if (ends.has(storedCorner(from))) {
      pushWorldPoint(positions, from, FLOOR_DATUM_Y)
      pushWorldPoint(positions, from, FLOOR_DATUM_Y - thickness)
    }
    if (starts.has(storedCorner(to))) {
      pushWorldPoint(positions, to, FLOOR_DATUM_Y - thickness)
      pushWorldPoint(positions, to, FLOOR_DATUM_Y)
    }
  }
  return positions
}

/** A part whose sides are split where they run over a ceiling of the story below. */
interface SplitBandPart extends BandPart {
  readonly overCeiling: readonly PlanEdge[]
}

function splitOverCeilings(part: BandPart, ceilingSides: readonly PlanEdge[]): SplitBandPart {
  const { along, apart } = splitEdgesAlong(part.sides, ceilingSides)
  return { ...part, sides: [...along, ...apart], overCeiling: along }
}

/** The finishes of a story with the materials that draw them. */
export interface StoryLook extends StoryFinishes {
  readonly materials: MaterialProvider
}

/** What the meshes of one band have in common. */
interface Band extends StoryLook {
  readonly floorId: string
  readonly thickness: number
  readonly corners: BandCorners
  /** The sides of the outline that lie over a ceiling of the story below. */
  readonly ceilingSides: readonly PlanEdge[]
}

/** The lines of one mesh of the band that the edge overlay leaves out. */
function omittedLinePositions(
  parts: readonly SplitBandPart[],
  { thickness, corners }: Band,
): number[] {
  return [
    ...parts.flatMap((part) => slabFootLinePositions(part.overCeiling, thickness)),
    ...parts.flatMap((part) => jointLinePositions(part.sides, thickness, corners)),
  ]
}

/** The mesh of the parts that stand under one element, or under none. */
function buildBandMesh(group: readonly BandPart[], band: Band): THREE.Mesh {
  const split = group.map((part) => splitOverCeilings(part, band.ceilingSides))
  const sections = split.map((part) => bandSection(part, band))
  const mesh = buildSectionMesh(sections, band.materials)
  const face = group[0]?.face
  if (face !== undefined) mesh.userData.element = wallElementRef(face.wallId)
  omitFromEdgeOverlay(mesh, omittedLinePositions(split, band))
  return mesh
}

/**
 * The band of the slab of `node`: the `sides` over a story below, as the foot of the walls that
 * stand on them. Each wall or bay has one mesh, which shows the finish of its faces and which a pick
 * and the selection outline take for that element. The mesh carries no entity id, so the near-wall
 * fade leaves it solid. The parts under no wall are a neutral mesh, which stays with the room: a
 * pick on it gives the room and nothing to paint.
 *
 * The edge overlay draws the band as one surface, with no line where one mesh goes on from another.
 * The foot of the band lies in the plane of the ceiling below, so it is split where it runs over
 * one, and the overlay draws no foot line there.
 */
export function buildBandMeshes(
  sides: readonly PlanEdge[],
  node: RoomSceneNode,
  look: StoryLook,
): THREE.Mesh[] {
  const parts = partsUnderFaces(sides, node.outerWallFaces ?? [])
  const band: Band = {
    ...look,
    floorId: node.floorId,
    thickness: roomSlabThickness(node),
    corners: bandCorners(parts),
    ceilingSides: node.sidesOverCeiling ?? [],
  }
  return groupByElement(parts).map((group) => buildBandMesh(group, band))
}
