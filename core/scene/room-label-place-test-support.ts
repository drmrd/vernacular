import type { Chimney, Point, Project, RoomRecord } from '../model/types'
import { floorWithWalls, GROUND, projectOf, wallsAround } from './room-cut-test-support'
import { deriveSceneGraph, type RoomSceneNode } from './scene-graph'

/** Two square rooms of 3000 mm joined by a passage of 1200 by 3000 mm. */
export const TWO_SQUARES_AND_A_PASSAGE: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 3000, y: 0 },
  { x: 3000, y: 3000 },
  { x: 2100, y: 3000 },
  { x: 2100, y: 6000 },
  { x: 3000, y: 6000 },
  { x: 3000, y: 9000 },
  { x: 0, y: 9000 },
  { x: 0, y: 6000 },
  { x: 900, y: 6000 },
  { x: 900, y: 3000 },
  { x: 0, y: 3000 },
]

/** Two rooms of 3000 by 800 mm joined by a passage 800 mm wide and 5200 mm long. */
export const SHALLOW_ROOMS_AND_A_PASSAGE: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 3000, y: 0 },
  { x: 3000, y: 800 },
  { x: 1900, y: 800 },
  { x: 1900, y: 6000 },
  { x: 3000, y: 6000 },
  { x: 3000, y: 6800 },
  { x: 0, y: 6800 },
  { x: 0, y: 6000 },
  { x: 1100, y: 6000 },
  { x: 1100, y: 800 },
  { x: 0, y: 800 },
]

/** Two square rooms of 3000 mm side by side, joined by a passage of 3000 by 800 mm. */
export const TWO_SQUARES_AND_A_SHALLOW_PASSAGE: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 3000, y: 0 },
  { x: 3000, y: 1100 },
  { x: 6000, y: 1100 },
  { x: 6000, y: 0 },
  { x: 9000, y: 0 },
  { x: 9000, y: 3000 },
  { x: 6000, y: 3000 },
  { x: 6000, y: 1900 },
  { x: 3000, y: 1900 },
  { x: 3000, y: 3000 },
  { x: 0, y: 3000 },
]

/** An L of 6000 by 6000 mm with arms of 1200 mm. */
export const L_SHAPE: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 6000, y: 0 },
  { x: 6000, y: 1200 },
  { x: 1200, y: 1200 },
  { x: 1200, y: 6000 },
  { x: 0, y: 6000 },
]

export function rectangleOutline(width: number, depth: number): Point[] {
  return [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: depth },
    { x: 0, y: depth },
  ]
}

export interface OneRoom {
  readonly outline: readonly Point[]
  readonly name?: string
  readonly stacks?: readonly Chimney[]
}

/** One ground floor with one room inside walls with ids `room-<index>`, named when `name` is set. */
export function oneRoomProject({ outline, name, stacks = [] }: OneRoom): Project {
  const walls = wallsAround('room', outline)
  const project = projectOf([floorWithWalls(GROUND, 0, walls)], stacks)
  if (name === undefined) return project
  const record: RoomRecord = {
    id: 'record',
    floorId: GROUND,
    boundary: walls.map((wall) => ({ wallId: wall.id })),
    name,
  }
  return { ...project, roomRecords: [record] }
}

/** The room of `oneRoomProject` as the scene graph derives it. */
export function onlyRoom(room: OneRoom): RoomSceneNode {
  const [derived] = deriveSceneGraph(oneRoomProject(room)).rooms
  if (derived === undefined) throw new Error('the outline closes no room')
  return derived
}
