import type { Project, RoomRecord, Wall } from '../model/types'
import { carriedAnchor } from '../topology/carried-anchor'
import {
  anchorUnanchoredRecords,
  rebindRoomRecords,
  returnAnchorsToTheirRooms,
} from '../topology/room-records-rebind'
import { derivePlanRooms } from '../topology/wall-network'
import { floorNetworkFor } from '../topology/wall-network-memo'
import type { CommandHandler } from './command'
import type { CommandRegistry } from './command-registry'

type WallsByFloor = ReadonlyMap<string, Project['floors'][number]['walls']>

/** The walls of one floor before and after a command. */
interface WallChange {
  readonly before: readonly Wall[]
  readonly after: readonly Wall[]
}

/** One wall is not a room, so a command that changed fewer walls of a record moved no room of it. */
const FEWEST_CHANGED_WALLS_FOR_A_SECOND_TRY = 2

function idsOfFloorsWithReplacedWalls(
  floors: Project['floors'],
  wallsBefore: WallsByFloor,
): string[] {
  return floors
    .filter((floor) => floor.walls !== wallsBefore.get(floor.id))
    .map((floor) => floor.id)
}

/**
 * The record with the faces of the room that it was bound to before the command, and with its anchor
 * moved with these faces. The stored faces can name more than that room: a partition that arrived
 * together with a closet left them as they were. Undefined when these faces give no motion, or when
 * the command changed too few of the walls that the stored faces name.
 */
function recordCarriedWithRoomFromBefore(
  record: RoomRecord,
  { before, after }: WallChange,
  projectBoundBefore: () => Project,
): RoomRecord | undefined {
  const storedWallIds = new Set(record.boundary.map(({ wallId }) => wallId))
  const changedWalls = after.filter((wall) => storedWallIds.has(wall.id) && !before.includes(wall))
  if (changedWalls.length < FEWEST_CHANGED_WALLS_FOR_A_SECOND_TRY) return undefined
  const boundBefore = projectBoundBefore().roomRecords?.find(({ id }) => id === record.id)
  const boundary = boundBefore?.boundary ?? record.boundary
  const anchor = carriedAnchor({ ...record, boundary }, before, after)
  return anchor === undefined ? undefined : { ...record, boundary, anchor }
}

/**
 * Moves the anchor of each record whose room moved whole, and returns the ids of these records. A
 * record keeps its stored faces when they give the motion. Otherwise it takes the faces of its room
 * from before the command, so that a later move does not match it with the rest of an old room.
 */
function carryAnchorsWithWalls(
  state: Project,
  floorsBefore: Project['floors'],
  changedFloorIds: readonly string[],
): ReadonlySet<string> {
  let boundBefore: Project | undefined
  const projectBoundBefore = (): Project =>
    (boundBefore ??= rebindRoomRecords({ ...state, floors: floorsBefore }, changedFloorIds))
  const changedFloors = state.floors.filter(({ id }) => changedFloorIds.includes(id))
  const carriedRecordIds = new Set<string>()
  const roomRecords = (state.roomRecords ?? []).map((record) => {
    const before = floorsBefore.find(({ id }) => id === record.floorId)?.walls
    const after = changedFloors.find(({ id }) => id === record.floorId)?.walls
    if (before === undefined || after === undefined) return record
    const anchor = carriedAnchor(record, before, after)
    const carriedRecord =
      anchor === undefined
        ? recordCarriedWithRoomFromBefore(record, { before, after }, projectBoundBefore)
        : { ...record, anchor }
    if (carriedRecord === undefined) return record
    carriedRecordIds.add(record.id)
    return carriedRecord
  })
  if (carriedRecordIds.size > 0) state.roomRecords = roomRecords
  return carriedRecordIds
}

function haveSameWallIds(first: ReadonlySet<Wall>, second: ReadonlySet<Wall>): boolean {
  const wallIds = new Set([...first, ...second].map(({ id }) => id))
  return wallIds.size === first.size && wallIds.size === second.size
}

/** Whether the walls that the command changed on a floor enclose a room without the other walls. */
function changedWallsEncloseRoom(
  floor: Project['floors'][number],
  floorWallsBefore: ReadonlySet<Wall>,
): boolean {
  const changedWalls = floor.walls.filter((wall) => !floorWallsBefore.has(wall))
  return (
    changedWalls.length > 0 &&
    derivePlanRooms(floorNetworkFor({ ...floor, walls: changedWalls })).length > 0
  )
}

/**
 * On each floor where the command moved a room and added and removed no wall, the ids of the records
 * none of whose walls it changed. The rebind does not match these records again.
 * A room moved when the command carried a record of the floor, or when the walls it changed enclose
 * a room by themselves. So a room moved across its copy in many commands does not take the faces of
 * the copy, and a room that moves across another does not take its name, also when the moving room
 * has no record. A partition that moves into a room is no room, so the record of that room takes
 * the faces of its new half.
 */
function idsOfRecordsThatStoodStill(
  state: Project,
  wallsBefore: WallsByFloor,
  carriedRecordIds: ReadonlySet<string>,
): ReadonlySet<string> {
  const recordsThatStoodStill = state.floors.flatMap((floor) => {
    const floorWallsBefore = new Set(wallsBefore.get(floor.id))
    if (!haveSameWallIds(floorWallsBefore, new Set(floor.walls))) return []
    const records = (state.roomRecords ?? []).filter(({ floorId }) => floorId === floor.id)
    const unchangedWalls = floor.walls.filter((wall) => floorWallsBefore.has(wall))
    const unchangedWallIds = new Set(unchangedWalls.map(({ id }) => id))
    const unchangedRecords = records.filter(({ boundary }) =>
      boundary.every(({ wallId }) => unchangedWallIds.has(wallId)),
    )
    if (unchangedRecords.length === 0) return []
    const roomMoved =
      records.some(({ id }) => carriedRecordIds.has(id)) ||
      changedWallsEncloseRoom(floor, floorWallsBefore)
    return roomMoved ? unchangedRecords : []
  })
  return new Set(recordsThatStoodStill.map(({ id }) => id))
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
 * together. When the handler leaves roomRecords alone, three steps come before the rebind: the
 * unanchored records of the edited floors are anchored against the walls from before the edit, the
 * anchor of each room that moved whole moves with its walls, and an anchor that now lies in another
 * room returns to its own. The last step covers the rooms that moved whole and the rooms that stood
 * still beside them. The rebind does not match the records of these rooms again. Other floors keep
 * their records untouched.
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
      let withAnchorsReturned: Project = state
      let idsLeftAsStored: ReadonlySet<string> | undefined
      const handlerLeftRecords = state.roomRecords === recordsBefore
      if (handlerLeftRecords) {
        anchorRecordsAgainstFloorsBefore(state, floorsBefore, changedFloorIds)
        const carriedIds = carryAnchorsWithWalls(state, floorsBefore, changedFloorIds)
        const stillIds = idsOfRecordsThatStoodStill(state, wallsBefore, carriedIds)
        idsLeftAsStored = new Set([...carriedIds, ...stillIds])
        withAnchorsReturned = returnAnchorsToTheirRooms(state, changedFloorIds, idsLeftAsStored)
      }
      const { roomRecords } = rebindRoomRecords(
        withAnchorsReturned,
        changedFloorIds,
        idsLeftAsStored,
      )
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
