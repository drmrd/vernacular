import type { Vector3 } from 'three'

import {
  cutTrianglesByCovers,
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
  type Point,
  type SurfaceRef,
  type Triangle,
  type WallFaceCovers,
  type WallSceneNode,
} from '../../core'

import { COMPONENTS_PER_VERTEX, type GeometrySection } from './geometry-utils'
import type { WallPiece } from './outdoor-wall-sections'
import { cornerTriplesOf, verticesOf } from './void-prism'

/** Face millimeters are x along the wall from its start and y above the floor of the story. */
function trianglesOnFace(positions: number[], wall: WallSceneNode): Triangle[] {
  const onFace = (world: Vector3): Point => ({
    x: distanceAlongWall(wall, worldToPlan(world)),
    y: world.y,
  })
  return cornerTriplesOf(positions).map(([a, b, c]) => [onFace(a), onFace(b), onFace(c)] as const)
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
