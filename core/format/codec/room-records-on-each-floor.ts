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
 * The records of floors that shared an id, each on every floor that it belongs to. The first of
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
 * The floors that a record belongs to: those with the most of its walls, and each other one that has
 * some of them and a room that the record names. The point of a record can lie in a room of any
 * story, so it settles the floor only when no floor has a wall of the record. A record that names no
 * room then goes to the first floor.
 */
function floorsNamedBy(record: RoomRecord, stories: readonly Story[]): readonly Floor[] {
  const namesRoomOf = ({ recordIds }: Story): boolean => recordIds.has(record.id)
  const withWalls = stories
    .map((story) => ({ story, wallCount: boundaryWallCount(story.floor, record) }))
    .filter(({ wallCount }) => wallCount > 0)
  const most = Math.max(...withWalls.map(({ wallCount }) => wallCount))
  const byWalls = withWalls
    .filter(({ story, wallCount }) => wallCount === most || namesRoomOf(story))
    .map(({ story }) => story)
  const chosen = byWalls.length > 0 ? byWalls : stories.filter(namesRoomOf)
  return (chosen.length > 0 ? chosen : stories.slice(0, 1)).map(({ floor }) => floor)
}

/** How many walls of the floor bounded the room of the record. */
function boundaryWallCount(floor: Floor, { boundary }: RoomRecord): number {
  const boundaryIds = new Set(boundary.map(({ wallId }) => wallId))
  return floor.walls.filter(({ id }) => boundaryIds.has(id)).length
}
