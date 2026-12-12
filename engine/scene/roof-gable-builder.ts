import * as THREE from 'three'

import {
  leftNormal,
  planToWorld,
  shift,
  subtract,
  surfaceDrawnAs,
  unit,
  type GableWallNode,
  type GableWallPiece,
  type Point,
  type Project,
  type RoofSceneNode,
} from '../../core'
import type { MaterialProvider } from '../materials/material-provider'

import { geometryFromSections, thicknessSpanningQuad, type GeometrySection } from './geometry-utils'
import { frameSurfaceUvs } from './surface-uvs'
import { SURFACE_BY_MATERIAL_INDEX_KEY } from './wall-surface-table'

/** A plan point at a height, as the corner of a face. */
export interface FaceCorner {
  plan: Point
  height: number
}

/** The four corners of one face line of a piece: its two ends at the bottom and the top. */
interface FaceLine {
  bottomFrom: FaceCorner
  bottomTo: FaceCorner
  topFrom: FaceCorner
  topTo: FaceCorner
}

/** Two triangles from four corners ordered around a face; the order sets the facing. */
export function quadPositions(corners: [FaceCorner, FaceCorner, FaceCorner, FaceCorner]): number[] {
  const world = corners.map(({ plan, height }) => {
    const point = planToWorld(plan, height)
    return new THREE.Vector3(point.x, point.y, point.z)
  })
  return thicknessSpanningQuad([world[0]!, world[1]!, world[2]!, world[3]!])
}

/** The piece's corners on the line `inwardOffset` to the inside of the edge line. */
function faceLine(wall: GableWallNode, piece: GableWallPiece, inwardOffset: number): FaceLine {
  const along = unit(subtract(wall.to, wall.from))
  const onLine = shift(wall.from, leftNormal(wall.from, wall.to), inwardOffset)
  const from = shift(onLine, along, piece.fromMm)
  const to = shift(onLine, along, piece.toMm)
  return {
    bottomFrom: { plan: from, height: piece.bottomAtFrom },
    bottomTo: { plan: to, height: piece.bottomAtTo },
    topFrom: { plan: from, height: piece.topAtFrom },
    topTo: { plan: to, height: piece.topAtTo },
  }
}

/** The two ends, the top, and the bottom between the outside and inside face lines. */
function junctionPositions(outside: FaceLine, inside: FaceLine): number[] {
  return [
    ...quadPositions([inside.bottomFrom, outside.bottomFrom, outside.topFrom, inside.topFrom]),
    ...quadPositions([outside.bottomTo, inside.bottomTo, inside.topTo, outside.topTo]),
    ...quadPositions([outside.topFrom, outside.topTo, inside.topTo, inside.topFrom]),
    ...quadPositions([inside.bottomFrom, inside.bottomTo, outside.bottomTo, outside.bottomFrom]),
  ]
}

/** A face section with the texture coordinates of the gable wall's frame, when the provider lays an image on it. */
function withFrameUvs(
  section: GeometrySection,
  wall: GableWallNode,
  materials: MaterialProvider,
): GeometrySection {
  const placement = materials.placement?.(section.role, section.ref)
  if (placement === undefined) return section
  return { ...section, uvs: Array.from(frameSurfaceUvs(section.positions, wall.frame, placement)) }
}

interface PaintContext {
  materials: MaterialProvider
  paint: Project['paint']
}

/** The face along a line, facing out of the roof outline (the right of the edge) or into it. */
function facePositions(line: FaceLine, facing: 'out' | 'in'): number[] {
  const { bottomFrom, bottomTo, topFrom, topTo } = line
  return facing === 'out'
    ? quadPositions([bottomFrom, bottomTo, topTo, topFrom])
    : quadPositions([bottomTo, bottomFrom, topFrom, topTo])
}

/** The outside face, the inside face, and the remaining faces, in material group order. */
function pieceSections(
  wall: GableWallNode,
  piece: GableWallPiece,
  context: PaintContext,
): GeometrySection[] {
  const half = wall.thickness / 2
  const outside = faceLine(wall, piece, wall.centerOffset - half)
  const inside = faceLine(wall, piece, wall.centerOffset + half)
  const outsideFace: GeometrySection = {
    role: 'exteriorFace',
    positions: facePositions(outside, 'out'),
    ref: surfaceDrawnAs(context.paint, wall.outside, wall.outsideFallback),
  }
  const insideFace: GeometrySection = {
    role: 'interiorFace',
    positions: facePositions(inside, 'in'),
    ref: wall.inside,
  }
  return [
    withFrameUvs(outsideFace, wall, context.materials),
    withFrameUvs(insideFace, wall, context.materials),
    { role: 'junction', positions: junctionPositions(outside, inside) },
  ]
}

/** One piece's prism; picks read the drawn faces' own references from its surface table. */
function pieceMesh(wall: GableWallNode, piece: GableWallPiece, context: PaintContext): THREE.Mesh {
  const sections = pieceSections(wall, piece, context)
  const material = sections.map((section) => context.materials.material(section.role, section.ref))
  const mesh = new THREE.Mesh(geometryFromSections(sections), material)
  mesh.userData[SURFACE_BY_MATERIAL_INDEX_KEY] = [wall.outside, wall.inside, null]
  return mesh
}

function isFlat(piece: GableWallPiece): boolean {
  return piece.topAtFrom === piece.bottomAtFrom && piece.topAtTo === piece.bottomAtTo
}

/** One prism mesh for each piece of each gable-end wall, in the floor group's space. */
export function buildGableWalls(
  node: RoofSceneNode,
  materials: MaterialProvider,
  paint: Project['paint'],
): THREE.Group {
  const group = new THREE.Group()
  for (const wall of node.gableWalls) {
    for (const piece of wall.pieces) {
      if (!isFlat(piece)) group.add(pieceMesh(wall, piece, { materials, paint }))
    }
  }
  return group
}
