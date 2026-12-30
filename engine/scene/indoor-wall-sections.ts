import { wallFaceAt, type DrawnIndoorFace } from '../../core'

import type { GeometrySection } from './geometry-utils'
import { isWallFaceSection, middleAlongMm, type WallPiece } from './outdoor-wall-sections'

/**
 * The sections of a piece of wall, with the finish of its room on each face toward a room. A pick
 * on such a face still gives the whole side of the wall.
 */
export function withIndoorFaces(
  sections: GeometrySection[],
  piece: WallPiece,
  indoor: readonly DrawnIndoorFace[] | undefined,
): GeometrySection[] {
  if (indoor === undefined) return sections
  const alongMm = middleAlongMm(piece)
  return sections.map((section) => {
    if (!isWallFaceSection(section)) return section
    const face = wallFaceAt(indoor, { ...section.ref, alongMm })
    return face === undefined
      ? section
      : { ...section, ref: face.surface, pickRef: section.pickRef ?? section.ref }
  })
}
