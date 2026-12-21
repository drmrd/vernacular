import type { Color } from '../../color/color'
import {
  solidTreatment,
  surfaceKey,
  type SurfaceRef,
  type SurfaceTreatment,
  withoutPaintEntry,
} from '../../model/paint'
import type { Project } from '../../model/types'
import type { CommandHandler, CommandOf } from '../command'
import type { CommandRegistrar } from '../command-registry'

/** The finish a surface takes when none is named explicitly. */
const DEFAULT_FINISH_ID = 'matte'

export const ASSIGN_SURFACE_TREATMENT = 'paint/assign'

export interface AssignSurfaceTreatmentParams {
  key: string
  treatment: SurfaceTreatment
}

export function assignSurfaceTreatment(
  ref: SurfaceRef,
  treatment: SurfaceTreatment,
): CommandOf<PaintCommands, typeof ASSIGN_SURFACE_TREATMENT> {
  return {
    type: ASSIGN_SURFACE_TREATMENT,
    params: { key: surfaceKey(ref), treatment },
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

const assignSurfaceTreatmentHandler: CommandHandler<Project, AssignSurfaceTreatmentParams> = {
  apply(state, params) {
    // Reassign the whole paint slice so the inverse-capture proxy records the
    // root-level change and undo restores the prior reference (including back to
    // an absent map).
    state.paint = { ...state.paint, [params.key]: params.treatment }
  },
}

export const CLEAR_SURFACE_PAINT = 'paint/clear'

export interface ClearSurfacePaintParams {
  key: string
}

export function clearSurfacePaint(
  ref: SurfaceRef,
): CommandOf<PaintCommands, typeof CLEAR_SURFACE_PAINT> {
  return {
    type: CLEAR_SURFACE_PAINT,
    params: { key: surfaceKey(ref) },
    description: 'Clear surface paint',
  }
}

const clearSurfacePaintHandler: CommandHandler<Project, ClearSurfacePaintParams> = {
  apply(state, params) {
    state.paint = withoutPaintEntry(state.paint, params.key)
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
