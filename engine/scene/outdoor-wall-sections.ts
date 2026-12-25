import {
  distanceAlongWall,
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
import { wallFaceRef } from './wall-prism'

/** The outdoor faces of the walls of a floor, and the paint that says what they draw. */
export interface OutdoorWalls {
  readonly faces: readonly OutdoorFace[]
  readonly paint: Project['paint']
}

/** One piece of a wall between two junctions. */
interface WallPiece {
  readonly host: WallSceneNode
  readonly path: WallSceneNode['path']
}

interface WallFaceSection extends GeometrySection {
  ref: Extract<SurfaceRef, { kind: 'wall-face' }>
}

function isWallFaceSection(section: GeometrySection): section is WallFaceSection {
  return section.ref?.kind === 'wall-face'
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
  return { ...section, ref: drawn, pickRef: wallFaceRef(wallId, side) }
}

/** The sections of a piece of wall, with the cladding on each face that stands outdoors. */
export function withOutdoorFaces(
  sections: GeometrySection[],
  { host, path }: WallPiece,
  outdoor: OutdoorWalls | undefined,
): GeometrySection[] {
  if (outdoor === undefined) return sections
  const alongMm = distanceAlongWall(host, midpoint(pathStart(path), pathEnd(path)))
  return sections.map((section) =>
    isWallFaceSection(section) && outdoorFaceAt(outdoor.faces, { ...section.ref, alongMm })
      ? outdoorFaceSection(section, { ...section.ref, floorId: host.floorId }, outdoor.paint)
      : section,
  )
}
