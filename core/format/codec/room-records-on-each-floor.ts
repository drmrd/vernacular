import type { Floor, RoomRecord } from '../../model/types'
import { deriveFloorPlanGeometry } from '../../topology/floor-plan-geometry'
import { freeIdFrom } from './free-id'

/** A floor that got a new id, with the first floor of the id that both had. */
export interface RepeatedFloor {
  readonly first: Floor
  readonly later: Floor
}

/** A floor under its own id, with the records that name a room of it under the id it shared. */
interface Story {
  readonly floor: Floor
  readonly recordIds: ReadonlySet<string>
}

/**
 * The records of floors that shared an id, each on every floor where it named a room. The first of
 * those floors keeps the record, and each other one gets a copy under a new id, which follows from
 * the document. A copy stands beside its original, because the order decides between two records of
 * one room.
 */
export function roomRecordsOnEachFloor(
  records: readonly RoomRecord[],
  repeated: readonly RepeatedFloor[],
): readonly RoomRecord[] {
  const storiesById = storiesBySharedId(records, repeated)
  const taken = new Set(records.map(({ id }) => id))
  return records.flatMap((record) => {
    const stories = storiesById.get(record.floorId)
    if (stories === undefined) return [record]
    return floorsNamedBy(record, stories).map((floor, index) => {
      const id = index === 0 ? record.id : freeIdFrom(record.id, taken)
      taken.add(id)
      return { ...record, id, floorId: floor.id }
    })
  })
}

function storiesBySharedId(
  records: readonly RoomRecord[],
  repeated: readonly RepeatedFloor[],
): ReadonlyMap<string | undefined, readonly Story[]> {
  const storiesById = new Map<string | undefined, readonly Story[]>()
  for (const { first, later } of repeated) {
    const stories = storiesById.get(first.id) ?? [storyOf(first, first.id, records)]
    storiesById.set(first.id, [...stories, storyOf(later, first.id, records)])
  }
  return storiesById
}

function storyOf(floor: Floor, sharedId: string, records: readonly RoomRecord[]): Story {
  const { rooms } = deriveFloorPlanGeometry({ ...floor, id: sharedId }, { records })
  return { floor, recordIds: new Set(rooms.flatMap(({ recordId }) => recordId ?? [])) }
}

/**
 * The floors with a room that the record names. A record that names no room, say because the walls
 * no longer close, goes to the floors that have all its walls, or else to the first floor.
 */
function floorsNamedBy(record: RoomRecord, stories: readonly Story[]): readonly Floor[] {
  const floors = stories.map(({ floor }) => floor)
  const withRoom = stories.filter(({ recordIds }) => recordIds.has(record.id))
  if (withRoom.length > 0) return withRoom.map(({ floor }) => floor)
  const withWalls = floors.filter((floor) => holdsBoundary(floor, record))
  return withWalls.length > 0 ? withWalls : floors.slice(0, 1)
}

/** Whether every wall that bounded the room of the record is on the floor. */
function holdsBoundary(floor: Floor, { boundary }: RoomRecord): boolean {
  const wallIds = new Set(floor.walls.map(({ id }) => id))
  return boundary.every(({ wallId }) => wallIds.has(wallId))
}
