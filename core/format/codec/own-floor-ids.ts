import type { Project } from '../../model/types'
import { FLOOR_PAINT_KEYS } from '../../paint/floor-paint-keys'
import { finishRegionsOnEachFloor, type CopiedOwners } from './finish-regions-on-each-floor'
import { floorIdsInUse } from './floor-ids-in-use'
import { copiedIdsOf, separateRepeats } from './free-id'
import {
  REGION_PAINT_KEYS,
  ROOM_PAINT_KEYS,
  paintedIds,
  withPaintOfCopies,
  type CopiedId,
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
  const { items: floors, repeated } = separateRepeats(project.floors, floorIdsInUse(project))
  if (repeated.length === 0) {
    return { project, floorIdsReplaced: false }
  }
  const floorCopies = copiedIdsOf(repeated)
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
