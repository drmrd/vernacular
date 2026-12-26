import type { Project } from '../model/types'
import { carriedAnchor } from '../topology/carried-anchor'
import { anchorUnanchoredRecords, rebindRoomRecords } from '../topology/room-records-rebind'
import type { CommandHandler } from './command'
import type { CommandRegistry } from './command-registry'

type WallsByFloor = ReadonlyMap<string, Project['floors'][number]['walls']>

function idsOfFloorsWithReplacedWalls(
  floors: Project['floors'],
  wallsBefore: WallsByFloor,
): string[] {
  return floors
    .filter((floor) => floor.walls !== wallsBefore.get(floor.id))
    .map((floor) => floor.id)
}

/** Moves the anchor of each record whose room moved whole, and returns the ids of these records. */
function carryAnchorsWithWalls(
  state: Project,
  wallsBefore: WallsByFloor,
  changedFloorIds: readonly string[],
): ReadonlySet<string> {
  const changedFloors = state.floors.filter(({ id }) => changedFloorIds.includes(id))
  const carriedRecordIds = new Set<string>()
  const roomRecords = (state.roomRecords ?? []).map((record) => {
    const floor = changedFloors.find(({ id }) => id === record.floorId)
    if (floor === undefined) return record
    const anchor = carriedAnchor(record, wallsBefore.get(floor.id) ?? [], floor.walls)
    if (anchor === undefined) return record
    carriedRecordIds.add(record.id)
    return { ...record, anchor }
  })
  if (carriedRecordIds.size > 0) state.roomRecords = roomRecords
  return carriedRecordIds
}

/**
 * The carried records and, on each floor that holds one of them, the records none of whose walls
 * the command changed.
 */
function recordIdsLeftAsStored(
  state: Project,
  wallsBefore: WallsByFloor,
  carriedRecordIds: ReadonlySet<string>,
): ReadonlySet<string> {
  const stillRecords = state.floors.flatMap((floor) => {
    const records = (state.roomRecords ?? []).filter(({ floorId }) => floorId === floor.id)
    if (!records.some(({ id }) => carriedRecordIds.has(id))) return []
    const floorWallsBefore = new Set(wallsBefore.get(floor.id))
    const unchangedWalls = floor.walls.filter((wall) => floorWallsBefore.has(wall))
    const unchangedWallIds = new Set(unchangedWalls.map(({ id }) => id))
    return records.filter(({ boundary }) =>
      boundary.every(({ wallId }) => unchangedWallIds.has(wallId)),
    )
  })
  return new Set([...carriedRecordIds, ...stillRecords.map(({ id }) => id)])
}

/** Anchors the unanchored records of the changed floors against the floors from before the edit. */
function anchorRecordsAgainstFloorsBefore(
  state: Project,
  floorsBefore: Project['floors'],
  changedFloorIds: readonly string[],
): void {
  const changedFloorHasUnanchoredRecord = (state.roomRecords ?? []).some(
    ({ anchor, floorId }) => anchor === undefined && changedFloorIds.some((id) => id === floorId),
  )
  if (!changedFloorHasUnanchoredRecord) return
  const anchored = anchorUnanchoredRecords({ ...state, floors: floorsBefore }, changedFloorIds)
  if (anchored.roomRecords !== undefined) state.roomRecords = anchored.roomRecords
}

/**
 * The handler followed by rebindRoomRecords for each floor whose walls array the handler replaced,
 * all inside the same command, so one undo reverts the wall change and the rebound records
 * together. When the handler leaves roomRecords alone, two steps come before the rebind: the
 * unanchored records of the edited floors are anchored against the walls from before the edit, and
 * the anchor of each room that moved whole moves with its walls. A record whose anchor moved keeps
 * its faces, so a room moved across its copy in many commands does not take the faces of the copy.
 * A record on the same floor none of whose walls changed stays as stored too, so a room that moves
 * across it does not take its name. Other floors keep their records untouched.
 */
export function withRoomRecordBinding<P>(
  handler: CommandHandler<Project, P>,
): CommandHandler<Project, P> {
  return {
    apply(state, params) {
      const recordsBefore = state.roomRecords
      const floorsBefore = state.floors
      const wallsBefore = new Map(floorsBefore.map((floor) => [floor.id, floor.walls]))
      handler.apply(state, params)
      const changedFloorIds = idsOfFloorsWithReplacedWalls(state.floors, wallsBefore)
      if (changedFloorIds.length === 0) return
      let idsLeftAsStored: ReadonlySet<string> | undefined
      const handlerLeftRecords = state.roomRecords === recordsBefore
      if (handlerLeftRecords) {
        anchorRecordsAgainstFloorsBefore(state, floorsBefore, changedFloorIds)
        const carriedRecordIds = carryAnchorsWithWalls(state, wallsBefore, changedFloorIds)
        idsLeftAsStored = recordIdsLeftAsStored(state, wallsBefore, carriedRecordIds)
      }
      const { roomRecords } = rebindRoomRecords(state, changedFloorIds, idsLeftAsStored)
      if (roomRecords !== undefined && roomRecords !== state.roomRecords) {
        state.roomRecords = roomRecords
      }
    },
  }
}

/**
 * Wraps every handler already in the registry with withRoomRecordBinding. Call it last: a handler
 * registered afterwards skips the rebind step.
 */
export function bindRoomRecordsInEveryHandler<Commands>(
  registry: CommandRegistry<Project, Commands>,
): void {
  for (const type of registry.types()) {
    const handler = registry.handlerFor(type)
    if (handler !== undefined) registry.register(type, withRoomRecordBinding(handler))
  }
}

/** A fresh id for a room record, unique across documents. */
export function newRoomRecordId(): string {
  return globalThis.crypto.randomUUID()
}
