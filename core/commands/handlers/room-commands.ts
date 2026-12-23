import type {
  PeriodId,
  Point,
  Project,
  RoomOverride,
  RoomPurposeId,
  RoomRecord,
  StyleTag,
} from '../../model/types'
import { facetHostsOf } from '../../topology/room-records'
import { bindingOfRoom } from '../../topology/room-records-rebind'
import { derivePlanRooms } from '../../topology/wall-network'
import { floorNetworkFor } from '../../topology/wall-network-memo'
import type { CommandHandler, CommandOf } from '../command'
import type { CommandRegistrar } from '../command-registry'
import { newRoomRecordId } from '../room-record-binding'
import { assertPositiveLength } from '../../units/length-bounds'

/** The room a room command edits: its id now, and the id of the record that holds its fields. */
export interface RoomTarget {
  readonly roomId: string
  /** The id of the room's record, or a new id when the room has no record yet. */
  readonly recordId: string
}

/**
 * The target of a room. The new record id it may carry travels in the command, so that the command
 * gives the same document on every copy of a document it is applied to.
 */
export function roomTarget(room: { readonly id: string; readonly recordId?: string }): RoomTarget {
  return { roomId: room.id, recordId: room.recordId ?? newRoomRecordId() }
}

export const SET_ROOM_NAME = 'room/set-name'

export interface SetRoomNameParams {
  target: RoomTarget
  name: string
}

export function setRoomName(
  target: RoomTarget,
  name: string,
): CommandOf<RoomCommands, typeof SET_ROOM_NAME> {
  return {
    type: SET_ROOM_NAME,
    params: { target, name },
    description: 'Name room',
  }
}

export const SET_ROOM_CUSTOM_POLYGON = 'room/set-custom-polygon'

export interface SetRoomCustomPolygonParams {
  target: RoomTarget
  polygon: Point[]
}

export function setRoomCustomPolygon(
  target: RoomTarget,
  polygon: Point[],
): CommandOf<RoomCommands, typeof SET_ROOM_CUSTOM_POLYGON> {
  return {
    type: SET_ROOM_CUSTOM_POLYGON,
    params: { target, polygon },
    description: 'Set room outline',
  }
}

// Each field may be explicitly set to `undefined` to clear it (falling back to
// the next level of the resolution hierarchy), so the patch type widens each
// optional field to allow `undefined` under `exactOptionalPropertyTypes`.
type RoomOverridePatch = { [Field in keyof RoomOverride]?: RoomOverride[Field] | undefined }

type BindingKey = Exclude<keyof RoomRecord, keyof RoomOverride>

const BINDING_KEYS: ReadonlySet<string> = new Set<BindingKey>([
  'id',
  'floorId',
  'boundary',
  'anchor',
])

function holdsAnyField(record: RoomOverridePatch): boolean {
  return Object.entries(record).some(
    ([key, value]) => !BINDING_KEYS.has(key) && value !== undefined,
  )
}

/** A record with the target's id and no fields, bound to the room the target names. */
function newRoomRecord(state: Project, target: RoomTarget): RoomRecord {
  const [found] = state.floors.flatMap((floor) => {
    const network = floorNetworkFor(floor)
    return derivePlanRooms(network)
      .filter((room) => room.id === target.roomId)
      .map((room) => ({ floorId: floor.id, room, facetHosts: facetHostsOf(network) }))
  })
  if (found === undefined) throw new Error(`No room has the id ${target.roomId}`)
  return { id: target.recordId, floorId: found.floorId, ...bindingOfRoom(found) }
}

// Reassigns the whole roomRecords slice to a new list, merging the patch over the target's record
// (or a new one bound to the target's room) and dropping the record once it holds no field.
// Reassigning the root-level slice lets the inverse-capture proxy record only the root's top-level
// change, so undo restores the prior reference (including back to an absent list).
function updateRoomRecord(state: Project, target: RoomTarget, patch: RoomOverridePatch): void {
  const records = state.roomRecords ?? []
  const existing = records.find((record) => record.id === target.recordId)
  if (existing === undefined && !holdsAnyField(patch)) return
  const updated = { ...(existing ?? newRoomRecord(state, target)), ...patch } as RoomRecord
  if (!holdsAnyField(updated)) {
    state.roomRecords = records.filter((record) => record.id !== target.recordId)
  } else if (existing === undefined) {
    state.roomRecords = [...records, updated]
  } else {
    state.roomRecords = records.map((record) => (record === existing ? updated : record))
  }
}

const setRoomNameHandler: CommandHandler<Project, SetRoomNameParams> = {
  apply(state, params) {
    updateRoomRecord(state, params.target, { name: params.name })
  },
}

const setRoomCustomPolygonHandler: CommandHandler<Project, SetRoomCustomPolygonParams> = {
  apply(state, params) {
    updateRoomRecord(state, params.target, { customPolygon: params.polygon })
  },
}

export const SET_ROOM_PURPOSE = 'room/set-purpose'

export interface SetRoomPurposeParams {
  target: RoomTarget
  purpose: RoomPurposeId | undefined
}

export function setRoomPurpose(
  target: RoomTarget,
  purpose: RoomPurposeId | undefined,
): CommandOf<RoomCommands, typeof SET_ROOM_PURPOSE> {
  return { type: SET_ROOM_PURPOSE, params: { target, purpose }, description: 'Set room purpose' }
}

const setRoomPurposeHandler: CommandHandler<Project, SetRoomPurposeParams> = {
  apply(state, params) {
    updateRoomRecord(state, params.target, { purpose: params.purpose })
  },
}

export const SET_ROOM_SUB_PURPOSE = 'room/set-sub-purpose'

export interface SetRoomSubPurposeParams {
  target: RoomTarget
  subPurpose: string | undefined
}

export function setRoomSubPurpose(
  target: RoomTarget,
  subPurpose: string | undefined,
): CommandOf<RoomCommands, typeof SET_ROOM_SUB_PURPOSE> {
  return {
    type: SET_ROOM_SUB_PURPOSE,
    params: { target, subPurpose },
    description: 'Set room sub-purpose',
  }
}

const setRoomSubPurposeHandler: CommandHandler<Project, SetRoomSubPurposeParams> = {
  apply(state, params) {
    updateRoomRecord(state, params.target, { subPurpose: params.subPurpose })
  },
}

export const SET_ROOM_PERIOD = 'room/set-period'

export interface SetRoomPeriodParams {
  target: RoomTarget
  period: PeriodId | undefined
}

export function setRoomPeriod(
  target: RoomTarget,
  period: PeriodId | undefined,
): CommandOf<RoomCommands, typeof SET_ROOM_PERIOD> {
  return { type: SET_ROOM_PERIOD, params: { target, period }, description: 'Set room period' }
}

const setRoomPeriodHandler: CommandHandler<Project, SetRoomPeriodParams> = {
  apply(state, params) {
    updateRoomRecord(state, params.target, { periodOverride: params.period })
  },
}

export const SET_ROOM_STYLE = 'room/set-style'

export interface SetRoomStyleParams {
  target: RoomTarget
  style: StyleTag | undefined
}

export function setRoomStyle(
  target: RoomTarget,
  style: StyleTag | undefined,
): CommandOf<RoomCommands, typeof SET_ROOM_STYLE> {
  return { type: SET_ROOM_STYLE, params: { target, style }, description: 'Set room style' }
}

const setRoomStyleHandler: CommandHandler<Project, SetRoomStyleParams> = {
  apply(state, params) {
    updateRoomRecord(state, params.target, { styleOverride: params.style })
  },
}

export const SET_ROOM_CEILING_HEIGHT = 'room/set-ceiling-height'

export interface SetRoomCeilingHeightParams {
  target: RoomTarget
  height: number | undefined
}

export function setRoomCeilingHeight(
  target: RoomTarget,
  height: number | undefined,
): CommandOf<RoomCommands, typeof SET_ROOM_CEILING_HEIGHT> {
  return {
    type: SET_ROOM_CEILING_HEIGHT,
    params: { target, height },
    description: 'Set room ceiling height',
  }
}

const setRoomCeilingHeightHandler: CommandHandler<Project, SetRoomCeilingHeightParams> = {
  apply(state, params) {
    if (params.height !== undefined) {
      assertPositiveLength(params.height, 'Ceiling height')
    }
    updateRoomRecord(state, params.target, { ceilingHeight: params.height })
  },
}

export interface RoomCommands {
  [SET_ROOM_NAME]: SetRoomNameParams
  [SET_ROOM_CUSTOM_POLYGON]: SetRoomCustomPolygonParams
  [SET_ROOM_PURPOSE]: SetRoomPurposeParams
  [SET_ROOM_SUB_PURPOSE]: SetRoomSubPurposeParams
  [SET_ROOM_PERIOD]: SetRoomPeriodParams
  [SET_ROOM_STYLE]: SetRoomStyleParams
  [SET_ROOM_CEILING_HEIGHT]: SetRoomCeilingHeightParams
}

export function registerRoomCommands(registry: CommandRegistrar<Project, RoomCommands>): void {
  registry.register(SET_ROOM_NAME, setRoomNameHandler)
  registry.register(SET_ROOM_CUSTOM_POLYGON, setRoomCustomPolygonHandler)
  registry.register(SET_ROOM_PURPOSE, setRoomPurposeHandler)
  registry.register(SET_ROOM_SUB_PURPOSE, setRoomSubPurposeHandler)
  registry.register(SET_ROOM_PERIOD, setRoomPeriodHandler)
  registry.register(SET_ROOM_STYLE, setRoomStyleHandler)
  registry.register(SET_ROOM_CEILING_HEIGHT, setRoomCeilingHeightHandler)
}
