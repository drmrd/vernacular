import type { Color } from '../../color/color'
import {
  isRoomSurface,
  roomSurfaceKey,
  type RoomSurfaceRef,
  solidTreatment,
  surfaceKey,
  type SurfaceRef,
  type SurfaceTreatment,
  withoutPaintEntry,
} from '../../model/paint'
import type { Project } from '../../model/types'
import { assertPositiveLength } from '../../units/length-bounds'
import type { CommandHandler, CommandOf } from '../command'
import type { CommandRegistrar } from '../command-registry'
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

/** An entry that already holds a size out of range keeps it, so an old file can still be edited. */
function requirePatternSize(treatment: SurfaceTreatment, held: SurfaceTreatment | undefined): void {
  if (treatment.kind !== 'pattern') return
  if (held?.kind === 'pattern' && held.scale === treatment.scale) return
  assertPositiveLength(treatment.scale, 'Size')
}

const assignSurfaceTreatmentHandler: CommandHandler<Project, AssignSurfaceTreatmentParams> = {
  apply(state, params) {
    requirePatternSize(params.treatment, state.paint?.[params.key])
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

export interface PaintCommands {
  [ASSIGN_SURFACE_TREATMENT]: AssignSurfaceTreatmentParams
  [CLEAR_SURFACE_PAINT]: ClearSurfacePaintParams
}

export function registerPaintCommands(registry: CommandRegistrar<Project, PaintCommands>): void {
  registry.register(ASSIGN_SURFACE_TREATMENT, assignSurfaceTreatmentHandler)
  registry.register(CLEAR_SURFACE_PAINT, clearSurfacePaintHandler)
}
