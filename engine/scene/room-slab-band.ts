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
  type RoomSceneNode,
} from '../../core'
import type { MaterialProvider } from '../materials/material-provider'

import { omitFromEdgeOverlay } from './edge-overlay'
import type { GeometrySection } from './geometry-utils'
import {
  FLOOR_DATUM_Y,
  insetEdge,
  pushWorldPoint,
  slabFootLinePositions,
  slabSidePositions,
} from './room-slab-sides'
import { withWallFaceUv } from './surface-uvs'
import { wallFaceRef } from './wall-prism'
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

/** A part as the wall face above it draws and is painted, or in the neutral look under none. */
function bandSection(
  { face, sides }: BandPart,
  thickness: number,
  materials: MaterialProvider,
): GeometrySection {
  const positions = slabSidePositions(sides, thickness)
  if (face === undefined) return { role: 'exteriorFace', positions }
  // The same role as the wall builder gives each side, whichever of them faces out.
  const role = face.side === 'left' ? 'interiorFace' : 'exteriorFace'
  const ref = wallFaceRef(face.wallId, face.side)
  // The room lies to the left of the stretch, so the way back has the outside on its left.
  return withWallFaceUv({ role, positions, ref }, leftNormal(face.to, face.from), materials)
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

/**
 * The band of the slab of `node`: the `sides` over a story below, as the foot of the walls that
 * stand on them. Each wall or bay has one mesh, which shows the finish of its faces and which a pick
 * takes for that element. The mesh carries no entity id, so the near-wall fade leaves it solid. The
 * parts under no wall are a neutral mesh, and a pick on it gives the room and nothing to paint.
 *
 * The edge overlay draws the band as one surface, with no line where one mesh goes on from another.
 * The foot of the band lies in the plane of the ceiling below, so it is split where it runs over
 * one, and the overlay draws no foot line there.
 */
export function buildBandMeshes(
  sides: readonly PlanEdge[],
  node: RoomSceneNode,
  materials: MaterialProvider,
): THREE.Mesh[] {
  const thickness = roomSlabThickness(node)
  const parts = partsUnderFaces(sides, node.outerWallFaces ?? [])
  const corners = bandCorners(parts)
  return groupByElement(parts).map((group) => {
    const split = group.map((part) => {
      const { along, apart } = splitEdgesAlong(part.sides, node.sidesOverCeiling ?? [])
      return { ...part, sides: [...along, ...apart], overCeiling: along }
    })
    const sections = split.map((part) => bandSection(part, thickness, materials))
    const mesh = buildSectionMesh(sections, materials)
    const face = group[0]?.face
    if (face !== undefined) mesh.userData.element = wallElementRef(face.wallId)
    omitFromEdgeOverlay(mesh, [
      ...split.flatMap((part) => slabFootLinePositions(part.overCeiling, thickness)),
      ...split.flatMap((part) => jointLinePositions(part.sides, thickness, corners)),
    ])
    return mesh
  })
}
