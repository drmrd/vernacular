import type * as THREE from 'three'

import {
  assignSurfaceTreatment,
  colorFromHex,
  deriveSceneGraph,
  drawnIndoorFaces,
  outdoorFaces,
  roomSurfaceRef,
  solidTreatment,
  type Point,
  type Project,
  type RoomSurfaceRef,
  type SurfaceRef,
  type SurfaceTreatment,
  type WallFaceCovers,
} from '../../core'
import {
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
} from '../../core/bay/bay-house-test-support'
import { roomNodeAt } from '../../core/commands/testing/room-finish-fixtures'
import { dispatcherFor } from '../../core/commands/testing/room-record-fixtures'

import type { MaterialProvider } from '../materials/material-provider'

import { RecordingProvider } from './recording-provider-test-support'
import { buildFloorWalls } from './wall-builder'

/** Divides the house, 8000 by 6000 mm, down the middle. The west is on its left. */
export const PARTITION = houseWall('partition', { x: 4000, y: 0 }, { x: 4000, y: 6000 })
export const WEST_POINT: Point = { x: 2000, y: 3000 }
export const EAST_POINT: Point = { x: 6000, y: 3000 }

export function partitionedHouse(): Project {
  return houseProject(houseFloor([], { walls: [...houseWalls(), PARTITION] }))
}

const PAINTED = solidTreatment(colorFromHex('#8a9a86'), 'matte')

export function finish(
  project: Project,
  ref: SurfaceRef,
  treatment: SurfaceTreatment = PAINTED,
): void {
  dispatcherFor(project).dispatch(assignSurfaceTreatment(ref, treatment))
}

/** Finishes the walls of the room at the point, and returns the surface that now names them. */
export function finishRoomWalls(
  project: Project,
  point: Point,
  treatment: SurfaceTreatment = PAINTED,
): RoomSurfaceRef {
  const walls = () => roomSurfaceRef('room-walls', roomNodeAt(project, point, 'ground'))
  finish(project, walls(), treatment)
  return walls()
}

export interface StoryBuild {
  materials: MaterialProvider
  regions?: readonly WallFaceCovers[]
}

/** The walls of the story, built with the outdoor and the indoor faces of that same story. */
export function builtStoryWalls(project: Project, { materials, regions }: StoryBuild): THREE.Group {
  const { walls, openings, planGeometry } = deriveSceneGraph(project)
  const geometry = planGeometry![0]!
  const group = buildFloorWalls({
    walls,
    openings,
    materials,
    outdoor: { faces: outdoorFaces(geometry), paint: project.paint },
    indoor: drawnIndoorFaces(geometry, project.paint),
    ...(regions && { regions }),
  })
  group.updateMatrixWorld(true)
  return group
}

export function wallsWithRooms(
  project: Project,
  materials: RecordingProvider = new RecordingProvider(),
): THREE.Group {
  return builtStoryWalls(project, { materials })
}
