import {
  cutTrianglesByCovers,
  distanceAlongWall,
  pathEnd,
  pathStart,
  planToWorld,
  shift,
  subtract,
  unit,
  worldToPlan,
  type FaceCover,
  type Point,
  type Triangle,
  type WallFaceCovers,
  type WallSceneNode,
} from '../../core'

import { COMPONENTS_PER_VERTEX, type GeometrySection } from './geometry-utils'
import type { WallPiece } from './outdoor-wall-sections'
import { verticesOf } from './void-prism'

const CORNERS_PER_TRIANGLE = 3

/** Face millimeters are x along the wall from its start and y above the floor of the story. */
function trianglesOnFace(positions: number[], wall: WallSceneNode): Triangle[] {
  const corners = verticesOf(positions).map((world) => ({
    x: distanceAlongWall(wall, worldToPlan(world)),
    y: world.y,
  }))
  return corners.flatMap((corner, index) =>
    index % CORNERS_PER_TRIANGLE === 0
      ? [[corner, corners[index + 1]!, corners[index + 2]!] as const]
      : [],
  )
}

/** Puts face millimeters back in the plane of a long face of the wall that holds `positions`. */
function worldPositions(
  triangles: readonly Triangle[],
  positions: number[],
  wall: WallSceneNode,
): number[] {
  const along = unit(subtract(pathEnd(wall.path), pathStart(wall.path)))
  const [corner] = verticesOf(positions.slice(0, COMPONENTS_PER_VERTEX))
  const onFace = worldToPlan(corner!)
  const start = shift(onFace, along, -distanceAlongWall(wall, onFace))
  return triangles.flat().flatMap((point: Point) => {
    const { x, y, z } = planToWorld(shift(start, along, point.x), point.y)
    return [x, y, z]
  })
}

/** The cells of one long face: a section for each cover, and one for what no cover holds. */
function cutFaceSection(
  section: GeometrySection,
  face: NonNullable<GeometrySection['face']>,
  { host, covers }: { host: WallSceneNode; covers: readonly FaceCover[] },
): GeometrySection[] {
  const cells = cutTrianglesByCovers(
    trianglesOnFace(section.positions, host),
    covers.map(({ pieces }) => pieces),
  )
  if (cells.every(({ cover }) => cover === undefined)) return [section]
  return cells.map(({ cover, triangles }) => {
    const positions = worldPositions(triangles, section.positions, host)
    if (cover === undefined) return { ...section, positions }
    const { surface } = covers[cover]!
    return { ...section, positions, ref: surface, pickRef: surface, face }
  })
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
    const onFace = covers.find((face) => face.wallId === wallId && face.side === side)
    return onFace === undefined
      ? [section]
      : cutFaceSection(section, { kind, wallId, side }, { host, covers: onFace.covers })
  })
}
