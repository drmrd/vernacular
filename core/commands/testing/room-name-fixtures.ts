import { elementRefOf } from '../../elements/element-ref-test-support'
import { createFloor, createWall } from '../../model/factories'
import type { Floor, Point, Project, RoomRecord, Wall } from '../../model/types'
import { deriveFloorPlanGeometry } from '../../topology/floor-plan-geometry'
import type { PlanRoom } from '../../topology/wall-face-records'
import { translateElements } from '../handlers/element-commands'
import {
  closedWalls,
  GROUND_FLOOR_ID,
  rectangleCorners,
  twoLoopsWithoutRecords,
} from './room-record-fixtures'

export const PARLOR = closedWalls('parlor', rectangleCorners({ x: 0, y: 0 }, { x: 4000, y: 3000 }))
export const PARLOR_LABEL = { name: 'Parlor', anchor: { x: 2000, y: 1500 } }
export const STUDY = closedWalls(
  'study',
  rectangleCorners({ x: 6000, y: 0 }, { x: 10000, y: 3000 }),
)
export const STUDY_LABEL = { name: 'Study', anchor: { x: 8000, y: 1500 } }

/** An L-shaped room with arms of 3000 mm. */
export const WIDE_L = closedWalls('l', [
  { x: 0, y: 0 },
  { x: 6000, y: 0 },
  { x: 6000, y: 3000 },
  { x: 3000, y: 3000 },
  { x: 3000, y: 6000 },
  { x: 0, y: 6000 },
])
/** Drawn apart from the L, to the south of it. */
export const BLOCK = closedWalls(
  'block',
  rectangleCorners({ x: 2800, y: -9000 }, { x: 3000, y: -6000 }),
)

/** The west part of a room of 8000 by 3000 mm, open to the east. */
export const WEST_OF_DIVIDER = [
  createWall({ x: 0, y: 3000 }, { x: 0, y: 0 }, { id: 'aw' }),
  createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { id: 'as' }),
  createWall({ x: 4000, y: 3000 }, { x: 0, y: 3000 }, { id: 'an' }),
]

export function floorOf(walls: readonly Wall[]): Floor {
  return createFloor(GROUND_FLOOR_ID, { id: GROUND_FLOOR_ID, walls: [...walls] })
}

function roomOn(rooms: readonly PlanRoom[], wallId: string): PlanRoom {
  const room = rooms.find((candidate) => candidate.faces.some((face) => face.wallId === wallId))
  if (room === undefined) throw new Error(`expected a room on wall ${wallId}`)
  return room
}

/** A named record of the room on this wall, bound as the floor is drawn now. */
export function namedRecord(
  floor: Floor,
  wallId: string,
  label: { name: string; anchor: Point },
): RoomRecord {
  const { faces } = roomOn(deriveFloorPlanGeometry(floor).rooms, wallId)
  const boundary = faces.map((face) => ({ wallId: face.wallId, side: face.side }))
  return { id: label.name, floorId: floor.id, boundary, ...label }
}

export function projectOf(floor: Floor, records: RoomRecord[]): Project {
  return { ...twoLoopsWithoutRecords(), floors: [floor], roomRecords: records }
}

/** The room on this wall, on whichever floor holds the wall, and the name that it shows. */
export function roomNamedOn(project: Project, wallId: string) {
  const floor = project.floors.find((candidate) =>
    candidate.walls.some((wall) => wall.id === wallId),
  )
  if (floor === undefined) throw new Error(`expected a floor with wall ${wallId}`)
  const records = project.roomRecords ?? []
  const { rooms } = deriveFloorPlanGeometry(floor, { records })
  const room = roomOn(rooms, wallId)
  return { room, name: records.find((record) => record.id === room.recordId)?.name }
}

/** The names that the rooms of the project show, in alphabetical order. */
export function namesShown(project: Project): string[] {
  return project.floors
    .flatMap((floor) => deriveFloorPlanGeometry(floor, { records: project.roomRecords }).rooms)
    .flatMap(({ name }) => (name === undefined ? [] : [name]))
    .sort()
}

export function move(walls: readonly Wall[], delta: Point) {
  const refs = walls.map((wall) => elementRefOf(`wall:${wall.id}`))
  return translateElements(refs, delta)
}
