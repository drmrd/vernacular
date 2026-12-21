import type { OpeningLight, ViewingConditions } from '../../model/environment-scene'
import type { Project } from '../../model/types'
import type { CommandHandler, CommandOf } from '../command'
import type { CommandRegistrar } from '../command-registry'

export const SET_OPENING_LIGHT = 'opening-light/set'

export interface SetOpeningLightParams {
  readonly light: ViewingConditions
}

export function setOpeningLight(
  light: ViewingConditions,
): CommandOf<OpeningLightCommands, typeof SET_OPENING_LIGHT> {
  return { type: SET_OPENING_LIGHT, params: { light }, description: 'Set opening light' }
}

const setOpeningLightHandler: CommandHandler<Project, SetOpeningLightParams> = {
  apply(state, params) {
    // Keep every key of the replaced record except the time and the weather, so
    // `extensions` and unknown keys survive; the new weather is added only when given.
    // Build `next` and reassign the whole root so the inverse-capture proxy records
    // the root-level change; otherwise undo back to "no light" would break.
    const next: OpeningLight = { ...state.openingLight, observedAt: params.light.observedAt }
    if (params.light.weather !== undefined) {
      next.weather = params.light.weather
    } else {
      delete next.weather
    }
    state.openingLight = next
  },
}

export const CLEAR_OPENING_LIGHT = 'opening-light/clear'

export function clearOpeningLight(): CommandOf<OpeningLightCommands, typeof CLEAR_OPENING_LIGHT> {
  return { type: CLEAR_OPENING_LIGHT, params: {}, description: 'Clear opening light' }
}

const clearOpeningLightHandler: CommandHandler<Project, Record<string, never>> = {
  apply(state) {
    delete state.openingLight
  },
}

export interface OpeningLightCommands {
  [SET_OPENING_LIGHT]: SetOpeningLightParams
  [CLEAR_OPENING_LIGHT]: Record<string, never>
}

export function registerOpeningLightCommands(
  registry: CommandRegistrar<Project, OpeningLightCommands>,
): void {
  registry.register(SET_OPENING_LIGHT, setOpeningLightHandler)
  registry.register(CLEAR_OPENING_LIGHT, clearOpeningLightHandler)
}
