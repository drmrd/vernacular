import {
  type FinishRegion,
  type FinishRegionPart,
  finishRegionRef,
  type FinishRegionScope,
  finishRegionsOfRoom,
  finishRegionsOfStoryExterior,
} from '../../model/finish-regions'
import { surfaceKey, type SurfaceTreatment } from '../../model/paint'
import { enteredNameOf } from '../../model/room-name'
import type { Project } from '../../model/types'
import { requirePatternSize } from '../../paint/pattern-length-rules'
import type { CommandHandler, CommandOf } from '../command'
import type { CommandRegistrar } from '../command-registry'
import { removePaintKeys } from './remove-paint-keys'
import { requireFloor } from './require-floor'
import { roomTarget, type RoomTarget } from './room-commands'
import { dropUnusedRoomRecord, ensureRoomRecord } from './room-finish-record'

export const ADD_FINISH_REGION = 'finish-region/add'
export const UPDATE_FINISH_REGION = 'finish-region/update'
export const REMOVE_FINISH_REGION = 'finish-region/remove'
export const REORDER_FINISH_REGION = 'finish-region/reorder'

export interface NewFinishRegion {
  id: string
  name?: string
  parts: readonly FinishRegionPart[]
  /** A room as `roomSurfaceRef` takes it, or the outside of a story. */
  target:
    | { kind: 'room'; room: { id: string; floorId: string; recordId?: string } }
    | { kind: 'story-exterior'; floorId: string }
}

export interface AddFinishRegionParams {
  region: FinishRegion
  /** For a region of a room: the room, and the record the region belongs to. */
  room?: RoomTarget
  treatment?: SurfaceTreatment
}

function scopeOfTarget(
  target: NewFinishRegion['target'],
): Pick<AddFinishRegionParams, 'room'> & { scope: FinishRegionScope } {
  if (target.kind === 'story-exterior') return { scope: target }
  const room = roomTarget(target.room)
  return { scope: { kind: 'room', roomRecordId: room.recordId }, room }
}

export function addFinishRegion(
  { target, ...region }: NewFinishRegion,
  treatment?: SurfaceTreatment,
): CommandOf<FinishRegionCommands, typeof ADD_FINISH_REGION> {
  const { scope, ...roomParam } = scopeOfTarget(target)
  const params = { region: { ...region, scope }, ...roomParam }
  return {
    type: ADD_FINISH_REGION,
    params: treatment === undefined ? params : { ...params, treatment },
    description: 'Add area',
  }
}

export type FinishRegionChanges = Partial<Pick<FinishRegion, 'name' | 'parts'>>

export interface UpdateFinishRegionParams {
  regionId: string
  /** An empty name removes the name, and so does a `name` key that holds undefined. */
  changes: FinishRegionChanges
}

/**
 * Replaces the name or the parts of a region. A `name` given as undefined removes the name, as a field
 * of a room record given as undefined is cleared. Leave the key out to keep the name.
 */
export function updateFinishRegion(
  regionId: string,
  changes: FinishRegionChanges,
): CommandOf<FinishRegionCommands, typeof UPDATE_FINISH_REGION> {
  return {
    type: UPDATE_FINISH_REGION,
    params: { regionId, changes },
    description: 'Change area',
  }
}

export interface RemoveFinishRegionParams {
  regionId: string
}

export function removeFinishRegion(
  regionId: string,
): CommandOf<FinishRegionCommands, typeof REMOVE_FINISH_REGION> {
  return {
    type: REMOVE_FINISH_REGION,
    params: { regionId },
    description: 'Remove area',
  }
}

export interface ReorderFinishRegionParams {
  regionId: string
  index: number
}

/** Moves a region so that it stands at `index` among the regions of its scope. */
export function reorderFinishRegion(
  regionId: string,
  index: number,
): CommandOf<FinishRegionCommands, typeof REORDER_FINISH_REGION> {
  return {
    type: REORDER_FINISH_REGION,
    params: { regionId, index },
    description: 'Reorder areas',
  }
}

function withoutEmptyName({ name, ...region }: FinishRegion): FinishRegion {
  const kept = enteredNameOf(name)
  return kept === undefined ? region : { ...region, name: kept }
}

const addFinishRegionHandler: CommandHandler<Project, AddFinishRegionParams> = {
  apply(state, { region, room, treatment }) {
    if (treatment !== undefined) requirePatternSize(treatment, state.paint)
    const existing = state.finishRegions ?? []
    if (region.scope.kind === 'story-exterior') requireFloor(state, region.scope.floorId)
    if (existing.some(({ id }) => id === region.id)) {
      throw new Error(`Finish region id already in use: ${region.id}`)
    }
    if (room !== undefined && !ensureRoomRecord(state, room)) return
    state.finishRegions = [...existing, withoutEmptyName(region)]
    if (treatment !== undefined) {
      state.paint = { ...state.paint, [surfaceKey(finishRegionRef(region))]: treatment }
    }
  },
}

function regionOf(state: Project, regionId: string): FinishRegion | undefined {
  return state.finishRegions?.find(({ id }) => id === regionId)
}

const updateFinishRegionHandler: CommandHandler<Project, UpdateFinishRegionParams> = {
  apply(state, { regionId, changes }) {
    const current = regionOf(state, regionId)
    if (current === undefined) return
    const updated = withoutEmptyName({ ...current, ...changes })
    state.finishRegions = (state.finishRegions ?? []).map((region) =>
      region === current ? updated : region,
    )
  },
}

/** Removes the regions that `isRemoved` matches with their paint; an emptied list leaves the document. */
export function removeFinishRegions(
  state: Project,
  isRemoved: (region: FinishRegion) => boolean,
): void {
  const regions = state.finishRegions ?? []
  const removed = regions.filter(isRemoved)
  if (removed.length === 0) return
  if (removed.length === regions.length) {
    delete state.finishRegions
  } else {
    state.finishRegions = regions.filter((region) => !removed.includes(region))
  }
  const removedKeys = new Set(removed.map((region) => surfaceKey(finishRegionRef(region))))
  removePaintKeys(state, (key) => removedKeys.has(key))
}

const removeFinishRegionHandler: CommandHandler<Project, RemoveFinishRegionParams> = {
  apply(state, { regionId }) {
    const scope = regionOf(state, regionId)?.scope
    removeFinishRegions(state, ({ id }) => id === regionId)
    if (scope?.kind === 'room') dropUnusedRoomRecord(state, scope.roomRecordId)
  },
}

function regionsOfScope(state: Project, scope: FinishRegionScope): FinishRegion[] {
  return scope.kind === 'room'
    ? finishRegionsOfRoom(state, scope.roomRecordId)
    : finishRegionsOfStoryExterior(state, scope.floorId)
}

const reorderFinishRegionHandler: CommandHandler<Project, ReorderFinishRegionParams> = {
  apply(state, { regionId, index }) {
    const moved = regionOf(state, regionId)
    if (moved === undefined) return
    const ofScope = regionsOfScope(state, moved.scope)
    const reordered = ofScope.filter((region) => region !== moved)
    reordered.splice(Math.max(0, index), 0, moved)
    // Each region of the scope takes a place that the scope held before, so no other scope moves.
    state.finishRegions = (state.finishRegions ?? []).map(
      (region) => reordered[ofScope.indexOf(region)] ?? region,
    )
  },
}

export interface FinishRegionCommands {
  [ADD_FINISH_REGION]: AddFinishRegionParams
  [UPDATE_FINISH_REGION]: UpdateFinishRegionParams
  [REMOVE_FINISH_REGION]: RemoveFinishRegionParams
  [REORDER_FINISH_REGION]: ReorderFinishRegionParams
}

export function registerFinishRegionCommands(
  registry: CommandRegistrar<Project, FinishRegionCommands>,
): void {
  registry.register(ADD_FINISH_REGION, addFinishRegionHandler)
  registry.register(UPDATE_FINISH_REGION, updateFinishRegionHandler)
  registry.register(REMOVE_FINISH_REGION, removeFinishRegionHandler)
  registry.register(REORDER_FINISH_REGION, reorderFinishRegionHandler)
}
