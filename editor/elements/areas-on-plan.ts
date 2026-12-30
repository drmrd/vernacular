import { useMemo } from 'react'
import {
  ceilingCovers,
  clearHolesOf,
  cornersOnCeiling,
  faceExtent,
  finishRegionCeiling,
  finishRegionProblems,
  finishRegionRef,
  outlineEdgeFacing,
  scopeFaces,
  storyWallTopMm,
  surfaceKey,
  type CeilingPoint,
  type CompassPoint,
  type FinishRegion,
  type FinishRegionInput,
  type FinishRegionScope,
  type FloorPlanGeometry,
  type NewFinishRegion,
  type PlanRoom,
  type Point,
  type Project,
  type SceneGraph,
  type ScopeFace,
  type SurfaceRef,
  type WallFaceId,
  type WallPath,
} from '../../core'
import type { CeilingBackdrop, CeilingPlan } from '../paint/ceiling-plan'
import { faceBackdrops } from '../plan/face-backdrops'
import type { NamedWall } from '../plan/finish-area-walls'
import { namesBySide } from './compass-side-names'

export type AreasTarget = NewFinishRegion['target']
type TargetRoom = Extract<AreasTarget, { kind: 'room' }>['room']

export interface AreasOnPlanProps {
  /** The room, or the outside of the story, whose areas are listed. */
  target: AreasTarget
  project: Readonly<Project>
  graph: SceneGraph
  /** The plan of the story of the target. */
  geometry: FloorPlanGeometry
}

function wallFaceRef(face: WallFaceId): SurfaceRef {
  return { kind: 'wall-face', ...face }
}

interface ScopeOfSides {
  kind: FinishRegionScope['kind']
  northBearing: number | undefined
}

/** The compass side that a wall face is on: of its room, or of its house for one outdoors. */
function sideOfFace(
  { side }: WallFaceId,
  { start, end }: WallPath,
  { kind, northBearing }: ScopeOfSides,
): CompassPoint {
  // Along this direction the room or the house is on the left, so the outside of the edge faces
  // away from it.
  const [from, to] = (side === 'left') === (kind === 'room') ? [start, end] : [end, start]
  const edge = [
    { id: 'wall', start: from },
    { id: 'back', start: to },
  ]
  return outlineEdgeFacing(edge, 'wall', northBearing) ?? 'north'
}

interface NamedScope extends ScopeOfSides {
  extentOf: (face: WallFaceId) => ReturnType<typeof faceExtent>
}

/** The walls with their lengths, and their names by the side that each is on. */
function namedWalls(
  faces: readonly ScopeFace[],
  { network }: FloorPlanGeometry,
  { extentOf, ...scope }: NamedScope,
): NamedWall[] {
  const pathOf = new Map(network.walls.map(({ id, path }) => [id, path]))
  const sides = faces.flatMap((scopeFace) => {
    const { face } = scopeFace
    const path = pathOf.get(face.wallId)
    const extent = extentOf(face)
    if (path === undefined || extent === undefined) return []
    const wall = { ...scopeFace, lengthMm: extent.toMm - extent.fromMm }
    return [{ id: surfaceKey(wallFaceRef(face)), wall, side: sideOfFace(face, path, scope) }]
  })
  const names = namesBySide(sides, 'wall')
  return sides.map(({ id, wall }) => ({ ...wall, name: names.get(id) ?? '' }))
}

/** The scope of the areas of a room, or of the outside of the story when there is none. A room with no
 *  record yet goes by its own id. */
function scopeOf(room: TargetRoom | undefined, floorId: string): FinishRegionScope {
  return room === undefined
    ? { kind: 'story-exterior', floorId }
    : { kind: 'room', roomRecordId: room.recordId ?? room.id }
}

/** The plan with a room that has no record yet under the name that `scopeOf` gives it. */
function planWithScope(
  geometry: FloorPlanGeometry,
  room: TargetRoom | undefined,
): FloorPlanGeometry {
  if (room === undefined || room.recordId !== undefined) return geometry
  const rooms = geometry.rooms.map((other) =>
    other.id === room.id ? { ...other, recordId: room.id } : other,
  )
  return { ...geometry, rooms }
}

/** The ceiling of the scope. Each wall runs as a person passes it with the room on the left, which is
 *  in the direction in which the wall is stored for its left side. */
function ceilingPlan(
  room: PlanRoom,
  walls: readonly NamedWall[],
  placesOf: (points: readonly CeilingPoint[]) => Point[],
): CeilingPlan {
  const ceilingWalls = walls.flatMap(({ face, name, lengthMm }) => {
    const [start, end] = placesOf([
      { ...face, along: { from: 'start', mm: 0 } },
      { ...face, along: { from: 'end', mm: 0 } },
    ])
    if (start === undefined || end === undefined) return []
    const edge = face.side === 'left' ? { from: start, to: end } : { from: end, to: start }
    return [{ ...edge, face, name, lengthMm }]
  })
  return { outline: room.clearPolygon, holes: clearHolesOf(room), walls: ceilingWalls }
}

/** What the diagram of the ceiling of a room shows for each area. */
function ceilingBackdrops(input: FinishRegionInput, { id }: PlanRoom) {
  const covers = ceilingCovers(input).find(({ roomId }) => roomId === id)?.covers ?? []
  return (region: FinishRegion): CeilingBackdrop => {
    const ownKey = surfaceKey(finishRegionRef(region))
    return {
      piecesOf: (part) =>
        finishRegionCeiling({ ...input, regions: [{ ...region, parts: [part] }] }, region.id),
      others: covers.flatMap(({ surface, pieces }) =>
        surfaceKey(surface) === ownKey ? [] : pieces,
      ),
    }
  }
}

/** The walls of the scope, the height that its areas can have, and the problems of an area. */
export function useAreasOnPlan({ target, project, graph, geometry }: AreasOnPlanProps) {
  const { floorId } = geometry
  const { finishRegions: regions, paint, site } = project
  const room = target.kind === 'room' ? target.room : undefined
  const wallTopMm = storyWallTopMm(graph.walls.filter((wall) => wall.floorId === floorId))
  const northBearing = site?.northBearing
  const { openings } = graph
  return useMemo(() => {
    const scope = scopeOf(room, floorId)
    const input = { geometry: planWithScope(geometry, room), wallTopMm, regions, paint }
    const faces = scopeFaces(input, scope)
    const problems = finishRegionProblems(input)
    const extentOf = (face: WallFaceId) => faceExtent(input, scope, face)
    const walls = namedWalls(faces, geometry, { kind: scope.kind, northBearing, extentOf })
    const planRoom = geometry.rooms.find(({ id }) => id === room?.id)
    return {
      walls,
      ceiling:
        planRoom &&
        ceilingPlan(planRoom, walls, (points) => cornersOnCeiling(input, scope, points)),
      ceilingBackdropOf: planRoom && ceilingBackdrops(input, planRoom),
      scopeHeightMm: faces[0] && extentOf(faces[0].face)?.topMm,
      problemsOf: ({ id }: FinishRegion) => problems.filter(({ regionId }) => regionId === id),
      backdropsOf: faceBackdrops(input, { extentOf, openings }),
    }
  }, [geometry, floorId, room, wallTopMm, regions, paint, northBearing, openings])
}
