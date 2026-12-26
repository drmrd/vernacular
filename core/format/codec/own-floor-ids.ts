import type { Floor, Project } from '../../model/types'
import { floorIdsInUse } from './floor-ids-in-use'
import { freeIdFrom } from './free-id'
import { FLOOR_PAINT_KEYS, ROOM_PAINT_KEYS, paintedIds, withFinishesOfCopies } from './painted-ids'
import { roomRecordsOnEachFloor, type RepeatedFloor } from './room-records-on-each-floor'

/** A project whose floors have different ids, and whether a floor needed a new id for that. */
export interface OwnFloorIds {
  readonly project: Project
  readonly floorIdsReplaced: boolean
}

/**
 * Gives each floor that repeats the id of an earlier floor an id of its own, since every lookup and
 * command names a floor by its id alone. The first floor keeps the id, so what refers to the id
 * refers to that floor, with two exceptions: each floor gets the finishes of the whole floor, and
 * the room records that belong to it with the finishes of those rooms. The new ids follow from the
 * document, so each read of one file gives the same ids.
 */
export function withOwnFloorIds(project: Project): OwnFloorIds {
  const { floors, repeated } = separateFloors(project)
  if (repeated.length === 0) {
    return { project, floorIdsReplaced: false }
  }
  const placed = withRecordsOnEachFloor(project, repeated)
  const floorCopies = repeated.map(({ first, later }) => ({
    originalId: first.id,
    copyId: later.id,
  }))
  const { paint } = placed
  const painted = paint && { paint: withFinishesOfCopies(paint, floorCopies, FLOOR_PAINT_KEYS) }
  return { project: { ...placed, floors, ...painted }, floorIdsReplaced: true }
}

/** The project with each room record on every floor that it belongs to, and the finishes with it. */
function withRecordsOnEachFloor(project: Project, repeated: readonly RepeatedFloor[]): Project {
  const { paint, roomRecords } = project
  if (roomRecords === undefined) return project
  const paintedRecordIds = paintedIds(paint, ROOM_PAINT_KEYS)
  const { records, copies } = roomRecordsOnEachFloor(roomRecords, repeated, paintedRecordIds)
  const painted = paint && { paint: withFinishesOfCopies(paint, copies, ROOM_PAINT_KEYS) }
  return { ...project, roomRecords: records, ...painted }
}

function separateFloors(project: Project): {
  readonly floors: Floor[]
  readonly repeated: readonly RepeatedFloor[]
} {
  const taken = floorIdsInUse(project)
  const firstById = new Map<string, Floor>()
  const repeated: RepeatedFloor[] = []
  const floors = project.floors.map((floor): Floor => {
    const first = firstById.get(floor.id)
    if (first === undefined) {
      firstById.set(floor.id, floor)
      return floor
    }
    const later = { ...floor, id: freeIdFrom(floor.id, taken) }
    taken.add(later.id)
    repeated.push({ first, later })
    return later
  })
  return { floors, repeated }
}
