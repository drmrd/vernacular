import type { Floor, Project } from '../../model/types'
import { finishRegionsOnEachFloor, type CopiedOwners } from './finish-regions-on-each-floor'
import { floorIdsInUse } from './floor-ids-in-use'
import { takeFreeIdFrom } from './free-id'
import {
  FLOOR_PAINT_KEYS,
  REGION_PAINT_KEYS,
  ROOM_PAINT_KEYS,
  paintedIds,
  withFinishesOfCopies,
  type CopiedId,
  type PaintKeyOf,
} from './painted-ids'
import { roomRecordsOnEachFloor, type RepeatedFloor } from './room-records-on-each-floor'

/** A project whose floors have different ids, and whether a floor needed a new id for that. */
export interface OwnFloorIds {
  readonly project: Project
  readonly floorIdsReplaced: boolean
}

/**
 * Gives each floor that repeats the id of an earlier floor an id of its own, since every lookup and
 * command names a floor by its id alone. The first floor keeps the id, so what refers to the id
 * refers to that floor, with these exceptions: each floor gets the finishes and the finish regions of
 * the whole floor, and the room records that belong to it with the finishes and the finish regions of
 * those rooms. The new ids follow from the document, so each read of one file gives the same ids.
 */
export function withOwnFloorIds(project: Project): OwnFloorIds {
  const { floors, repeated } = separateFloors(project)
  if (repeated.length === 0) {
    return { project, floorIdsReplaced: false }
  }
  const floorCopies = repeated.map(({ first, later }) => ({
    originalId: first.id,
    copyId: later.id,
  }))
  const { project: recordsPlaced, recordCopies } = withRecordsOnEachFloor(project, repeated)
  const owners = { floors: floorCopies, roomRecords: recordCopies }
  const regionsPlaced = withRegionsOnEachFloor(recordsPlaced, owners)
  const painted = withPaintOfCopies(regionsPlaced, floorCopies, FLOOR_PAINT_KEYS)
  return { project: { ...painted, floors }, floorIdsReplaced: true }
}

/** The project with each room record on every floor that it belongs to, and the finishes with it. */
function withRecordsOnEachFloor(
  project: Project,
  repeated: readonly RepeatedFloor[],
): { readonly project: Project; readonly recordCopies: readonly CopiedId[] } {
  const { paint, roomRecords, finishRegions = [] } = project
  if (roomRecords === undefined) return { project, recordCopies: [] }
  const namedRecordIds = [
    ...paintedIds(paint, ROOM_PAINT_KEYS),
    ...finishRegions.flatMap(({ scope }) => (scope.kind === 'room' ? [scope.roomRecordId] : [])),
  ]
  const { records, copies } = roomRecordsOnEachFloor(roomRecords, repeated, namedRecordIds)
  const placed = { ...project, roomRecords: records }
  return { project: withPaintOfCopies(placed, copies, ROOM_PAINT_KEYS), recordCopies: copies }
}

/** The project with a copy of each finish region for each copy of its owner, and its finish with it. */
function withRegionsOnEachFloor(project: Project, owners: CopiedOwners): Project {
  const { paint, finishRegions } = project
  if (finishRegions === undefined) return project
  const paintedRegionIds = paintedIds(paint, REGION_PAINT_KEYS)
  const { regions, copies } = finishRegionsOnEachFloor(finishRegions, owners, paintedRegionIds)
  return withPaintOfCopies({ ...project, finishRegions: regions }, copies, REGION_PAINT_KEYS)
}

/** The project in which each copy also has the finishes that its original has under the keys. */
function withPaintOfCopies(
  project: Project,
  copies: readonly CopiedId[],
  keys: readonly PaintKeyOf[],
): Project {
  const { paint } = project
  return paint === undefined
    ? project
    : { ...project, paint: withFinishesOfCopies(paint, copies, keys) }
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
    const later = { ...floor, id: takeFreeIdFrom(floor.id, taken) }
    repeated.push({ first, later })
    return later
  })
  return { floors, repeated }
}
