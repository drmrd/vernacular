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

/** The section of an outdoor face, which draws the first painted surface of its draw list. */
function outdoorFaceSection(
  section: WallFaceSection,
  floorId: string,
  paint: Project['paint'],
): GeometrySection {
  const { wallId, side } = section.ref
  const drawn = surfaceDrawnAs(paint, outdoorFaceDrawList(wallId, side, floorId))
  return { ...section, ref: drawn, pickRef: section.ref }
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
      ? outdoorFaceSection(section, host.floorId, outdoor.paint)
      : section,
  )
}
