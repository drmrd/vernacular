import {
  distanceAlongWall,
  exteriorRegionRef,
  midpoint,
  outdoorFaceAt,
  outdoorFaceDrawList,
  pathEnd,
  pathStart,
  surfaceDrawnAs,
  type OutdoorFace,
  type Project,
  type SurfaceRef,
  type WallSceneNode,
} from '../../core'

import type { GeometrySection } from './geometry-utils'

/** The outdoor faces of the walls of a floor, and the paint that says what they draw. */
export interface OutdoorWalls {
  readonly faces: readonly OutdoorFace[]
  readonly paint: Project['paint']
}

/** One piece of a wall between two junctions. */
export interface WallPiece {
  readonly host: WallSceneNode
  readonly path: WallSceneNode['path']
}

interface WallFaceSection extends GeometrySection {
  ref: Extract<SurfaceRef, { kind: 'wall-face' }>
}

export function isWallFaceSection(section: GeometrySection): section is WallFaceSection {
  return section.ref?.kind === 'wall-face'
}

/** The distance of the middle of a piece from the start of its wall, in millimeters. */
export function middleAlongMm({ host, path }: WallPiece): number {
  return distanceAlongWall(host, midpoint(pathStart(path), pathEnd(path)))
}

/** One side of a wall, on the floor that the wall belongs to. */
interface WallSideOnFloor {
  readonly wallId: string
  readonly side: 'left' | 'right'
  readonly floorId: string
}

/** The section of an outdoor face, which draws the first painted surface of its draw list. */
export function outdoorFaceSection(
  section: GeometrySection,
  { wallId, side, floorId }: WallSideOnFloor,
  paint: Project['paint'],
): GeometrySection {
  const drawn = surfaceDrawnAs(paint, outdoorFaceDrawList(wallId, side, floorId))
  return { ...section, ref: drawn, pickRef: exteriorRegionRef(wallId, side) }
}

/** The sections of a piece of wall, with the cladding on each face that stands outdoors. */
export function withOutdoorFaces(
  sections: GeometrySection[],
  piece: WallPiece,
  outdoor: OutdoorWalls | undefined,
): GeometrySection[] {
  if (outdoor === undefined) return sections
  const alongMm = middleAlongMm(piece)
  return sections.map((section) =>
    isWallFaceSection(section) && outdoorFaceAt(outdoor.faces, { ...section.ref, alongMm })
      ? outdoorFaceSection(section, { ...section.ref, floorId: piece.host.floorId }, outdoor.paint)
      : section,
  )
}
