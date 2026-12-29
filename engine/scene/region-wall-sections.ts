import {
  distanceAlongWall,
  midpoint,
  pathEnd,
  pathStart,
  planToWorld,
  pointInPolygon,
  rawWallId,
  shift,
  subtract,
  unit,
  worldToPlan,
  type FaceCover,
  type OutlineWallFace,
  type SurfaceRef,
  type WallFaceCovers,
  type WallSceneNode,
} from '../../core'

import { cutSectionByCovers, firstVertexOf, type SectionPlane } from './cut-section-by-covers'
import type { GeometrySection } from './geometry-utils'
import type { WallPiece } from './outdoor-wall-sections'

/** Face millimeters are x along the wall from its start and y above the floor of the story. */
function planeOfFace(section: GeometrySection, wall: WallSceneNode): SectionPlane {
  const along = unit(subtract(pathEnd(wall.path), pathStart(wall.path)))
  const onFace = worldToPlan(firstVertexOf(section))
  const start = shift(onFace, along, -distanceAlongWall(wall, onFace))
  return {
    toPlane: (world) => ({ x: distanceAlongWall(wall, worldToPlan(world)), y: world.y }),
    toWorld: (point) => planToWorld(shift(start, along, point.x), point.y),
  }
}

/** The cells of one long face: a section for each cover, and one for what no cover holds. */
function cutFaceSection(
  section: GeometrySection,
  face: NonNullable<GeometrySection['face']>,
  { host, covers }: { host: WallSceneNode; covers: readonly FaceCover[] },
): GeometrySection[] {
  return cutSectionByCovers(section, covers, planeOfFace(section, host)).map((cell) =>
    cell.surface === undefined
      ? cell.section
      : { ...cell.section, ref: cell.surface, pickRef: cell.surface, face },
  )
}

/** The covers on one side of a wall, topmost first. */
function coversOnSide(
  covers: readonly WallFaceCovers[],
  { wallId, side }: Pick<WallFaceCovers, 'wallId' | 'side'>,
): readonly FaceCover[] | undefined {
  return covers.find((face) => face.wallId === wallId && face.side === side)?.covers
}

/** The region that the middle of a stretch of a wall face draws at its lowest edge, if any. */
export function regionAtLowestEdge(
  face: OutlineWallFace,
  walls: readonly WallSceneNode[],
  covers: readonly WallFaceCovers[],
): SurfaceRef | undefined {
  const onSide = coversOnSide(covers, face)
  const host = walls.find((wall) => rawWallId(wall) === face.wallId)
  if (onSide === undefined || host === undefined) return undefined
  const middle = { x: distanceAlongWall(host, midpoint(face.from, face.to)), y: 0 }
  return onSide.find(({ pieces }) => pieces.some((piece) => pointInPolygon(middle, piece)))?.surface
}

/**
 * The sections of a piece of wall, with each long face cut by the covers on it. A region is part of
 * the face and never a mesh in front of it (ADR-0326).
 */
export function withFinishRegions(
  sections: GeometrySection[],
  { host }: WallPiece,
  covers: readonly WallFaceCovers[],
): GeometrySection[] {
  if (covers.length === 0) return sections
  return sections.flatMap((section) => {
    const drawnOn = section.pickRef ?? section.ref
    if (drawnOn?.kind !== 'wall-face') return [section]
    const { kind, wallId, side } = drawnOn
    const onSide = coversOnSide(covers, { wallId, side })
    return onSide === undefined
      ? [section]
      : cutFaceSection(section, { kind, wallId, side }, { host, covers: onSide })
  })
}
