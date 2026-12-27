import type { Color } from '../../color/color'
import { finishRegionRef } from '../../model/finish-regions'
import {
  isRoomSurface,
  roomSurfaceKey,
  type RoomSurfaceRef,
  solidTreatment,
  SURFACE_KEY_SEPARATOR,
  surfaceKey,
  type SurfaceRef,
  type SurfaceTreatment,
  withoutPaintEntry,
} from '../../model/paint'
import type { Project } from '../../model/types'
import { assertPositiveLength } from '../../units/length-bounds'
import type { CommandHandler, CommandOf } from '../command'
import type { CommandRegistrar } from '../command-registry'
import { replacePaint } from './replace-paint'
import { roomTarget, type RoomTarget } from './room-commands'
import { dropUnusedRoomRecord, ensureRoomRecord } from './room-finish-record'

/** The finish a surface takes when none is named explicitly. */
const DEFAULT_FINISH_ID = 'matte'

export const ASSIGN_SURFACE_TREATMENT = 'paint/assign'

export interface AssignSurfaceTreatmentParams {
  key: string
  treatment: SurfaceTreatment
  /** For a room's own floor or ceiling: the room, and the record the finish belongs to. */
  room?: RoomTarget
}

function roomSurfaceTarget(ref: RoomSurfaceRef): { key: string; room: RoomTarget } {
  const { roomId: id, roomRecordId: recordId } = ref
  const room = roomTarget(recordId === undefined ? { id } : { id, recordId })
  return { key: roomSurfaceKey(ref.kind, room.recordId), room }
}

export function assignSurfaceTreatment(
  ref: SurfaceRef,
  treatment: SurfaceTreatment,
): CommandOf<PaintCommands, typeof ASSIGN_SURFACE_TREATMENT> {
  const target = isRoomSurface(ref) ? roomSurfaceTarget(ref) : { key: surfaceKey(ref) }
  return {
    type: ASSIGN_SURFACE_TREATMENT,
    params: { ...target, treatment },
    description: 'Paint surface',
  }
}

export function assignSurfacePaint(
  ref: SurfaceRef,
  color: Color,
  finishId: string = DEFAULT_FINISH_ID,
): CommandOf<PaintCommands, typeof ASSIGN_SURFACE_TREATMENT> {
  return assignSurfaceTreatment(ref, solidTreatment(color, finishId))
}

/**
 * A size out of range is taken when an entry of the project, under any key, already holds the same
 * pattern at that size, so an old file can still be edited: a surface that shows an inherited
 * pattern gets its own copy when one value changes. `stored` is the paint before the command.
 */
export function requirePatternSize(treatment: SurfaceTreatment, stored: Project['paint']): void {
  if (treatment.kind !== 'pattern') return
  const { patternId, scale } = treatment
  const isStored = Object.values(stored ?? {}).some(
    (entry) => entry.kind === 'pattern' && entry.patternId === patternId && entry.scale === scale,
  )
  if (!isStored) assertPositiveLength(scale, 'Size')
}

function namesMissingRegion(state: Project, key: string): boolean {
  return (
    key.startsWith(`finish-region${SURFACE_KEY_SEPARATOR}`) &&
    !state.finishRegions?.some((region) => surfaceKey(finishRegionRef(region)) === key)
  )
}

const assignSurfaceTreatmentHandler: CommandHandler<Project, AssignSurfaceTreatmentParams> = {
  apply(state, params) {
    requirePatternSize(params.treatment, state.paint)
    if (namesMissingRegion(state, params.key)) return
    if (params.room !== undefined && !ensureRoomRecord(state, params.room)) return
    // Reassign the whole paint slice so the inverse-capture proxy records the
    // root-level change and undo restores the prior reference (including back to
    // an absent map).
    state.paint = { ...state.paint, [params.key]: params.treatment }
  },
}

export const CLEAR_SURFACE_PAINT = 'paint/clear'

export interface ClearSurfacePaintParams {
  key: string
  /** For a room's own floor or ceiling: the record to remove when nothing else uses it. */
  roomRecordId?: string
}

export function clearSurfacePaint(
  ref: SurfaceRef,
): CommandOf<PaintCommands, typeof CLEAR_SURFACE_PAINT> {
  const key = surfaceKey(ref)
  const roomRecordId = isRoomSurface(ref) ? ref.roomRecordId : undefined
  return {
    type: CLEAR_SURFACE_PAINT,
    params: roomRecordId === undefined ? { key } : { key, roomRecordId },
    description: 'Clear surface paint',
  }
}

const clearSurfacePaintHandler: CommandHandler<Project, ClearSurfacePaintParams> = {
  apply(state, params) {
    const remaining = withoutPaintEntry(state.paint, params.key)
    if (remaining === state.paint) return
    state.paint = remaining
    if (params.roomRecordId !== undefined) dropUnusedRoomRecord(state, params.roomRecordId)
  },
}

export const SET_SURFACE_ENTRIES = 'paint/set-entries'

export interface SurfaceEntryChange {
  surface: SurfaceRef
  /** Left out, the entry of the surface is removed. */
  treatment?: SurfaceTreatment
}

export interface SetSurfaceEntriesParams {
  /** The last entry of a key wins. An entry without a treatment removes the stored one. */
  entries: readonly { key: string; treatment?: SurfaceTreatment }[]
}

/** Stores and removes the entries of several surfaces in one step. Refuses the surfaces of a room. */
export function setSurfaceEntries(
  changes: readonly SurfaceEntryChange[],
  description: string,
): CommandOf<PaintCommands, typeof SET_SURFACE_ENTRIES> {
  const entries = changes.map(({ surface, ...change }) => {
    // A room finish needs a room record, and this command writes none.
    if (isRoomSurface(surface)) {
      throw new Error('Cannot set the finish of a room together with other surfaces')
    }
    return { key: surfaceKey(surface), ...change }
  })
  return { type: SET_SURFACE_ENTRIES, params: { entries }, description }
}

const setSurfaceEntriesHandler: CommandHandler<Project, SetSurfaceEntriesParams> = {
  apply(state, params) {
    let paint = state.paint
    for (const { key, treatment } of params.entries) {
      if (treatment === undefined) {
        paint = withoutPaintEntry(paint, key)
      } else {
        requirePatternSize(treatment, state.paint)
        if (namesMissingRegion(state, key)) continue
        paint = { ...paint, [key]: treatment }
      }
    }
    replacePaint(state, paint)
  },
}

export interface PaintCommands {
  [ASSIGN_SURFACE_TREATMENT]: AssignSurfaceTreatmentParams
  [CLEAR_SURFACE_PAINT]: ClearSurfacePaintParams
  [SET_SURFACE_ENTRIES]: SetSurfaceEntriesParams
}

export function registerPaintCommands(registry: CommandRegistrar<Project, PaintCommands>): void {
  registry.register(ASSIGN_SURFACE_TREATMENT, assignSurfaceTreatmentHandler)
  registry.register(CLEAR_SURFACE_PAINT, clearSurfacePaintHandler)
  registry.register(SET_SURFACE_ENTRIES, setSurfaceEntriesHandler)
}
