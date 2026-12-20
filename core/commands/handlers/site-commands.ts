import type { LatLong, Obstruction, Site } from '../../model/site'
import type { Project } from '../../model/types'
import { checkNumber } from '../../model/require-rule'
import type { Command, CommandHandler } from '../command'
import type { CommandRegistry } from '../command-registry'
import type { ProjectCommandMap } from '../project-command-map'
import { MAX_LENGTH_MM } from '../../units/length-bounds'

export const SET_SITE_LOCATION = 'site/set-location'

export interface SetSiteLocationParams {
  latLong: LatLong
}

export function setSiteLocation(latLong: LatLong): Command<SetSiteLocationParams> {
  return { type: SET_SITE_LOCATION, params: { latLong }, description: 'Set site location' }
}

const setSiteLocationHandler: CommandHandler<Project, SetSiteLocationParams> = {
  apply(state, params) {
    // Reassign the whole site slice so the inverse-capture proxy records the
    // root-level change and undo restores the prior reference (including back to
    // an absent site).
    state.site = { ...state.site, latLong: params.latLong }
  },
}

export const SET_SITE_NORTH_BEARING = 'site/set-north-bearing'

export interface SetSiteNorthBearingParams {
  northBearing: number
}

export function setSiteNorthBearing(northBearing: number): Command<SetSiteNorthBearingParams> {
  return {
    type: SET_SITE_NORTH_BEARING,
    params: { northBearing },
    description: 'Set site north bearing',
  }
}

const setSiteNorthBearingHandler: CommandHandler<Project, SetSiteNorthBearingParams> = {
  apply(state, params) {
    state.site = { ...state.site, northBearing: params.northBearing }
  },
}

export const SET_SITE_TIMEZONE = 'site/set-timezone'

export interface SetSiteTimezoneParams {
  timezone: string
}

export function setSiteTimezone(timezone: string): Command<SetSiteTimezoneParams> {
  return { type: SET_SITE_TIMEZONE, params: { timezone }, description: 'Set site timezone' }
}

const setSiteTimezoneHandler: CommandHandler<Project, SetSiteTimezoneParams> = {
  apply(state, params) {
    state.site = { ...state.site, timezone: params.timezone }
  },
}

export const SET_SITE_GRADE_ELEVATION = 'site/set-grade-elevation'

export interface SetSiteGradeElevationParams {
  gradeElevation: number
}

export function setSiteGradeElevation(
  gradeElevation: number,
): Command<SetSiteGradeElevationParams> {
  return {
    type: SET_SITE_GRADE_ELEVATION,
    params: { gradeElevation },
    description: 'Set site ground level',
  }
}

const setSiteGradeElevationHandler: CommandHandler<Project, SetSiteGradeElevationParams> = {
  apply(state, params) {
    checkNumber(
      params.gradeElevation,
      (value) => Math.abs(value) <= MAX_LENGTH_MM,
      'The ground level must be a number within 100 m of floor zero.',
    )
    state.site = { ...state.site, gradeElevation: params.gradeElevation }
  },
}

export const CLEAR_SITE_GRADE_ELEVATION = 'site/clear-grade-elevation'

export function clearSiteGradeElevation(): Command<Record<string, never>> {
  return {
    type: CLEAR_SITE_GRADE_ELEVATION,
    params: {},
    description: 'Clear site ground level',
  }
}

const clearSiteGradeElevationHandler: CommandHandler<Project, Record<string, never>> = {
  apply(state) {
    if (!state.site) return
    const rebuilt: Site = { ...state.site }
    delete rebuilt.gradeElevation
    state.site = rebuilt
  },
}

export const ADD_OBSTRUCTION = 'site/add-obstruction'

export interface AddObstructionParams {
  obstruction: Obstruction
}

export function addObstruction(obstruction: Obstruction): Command<AddObstructionParams> {
  return { type: ADD_OBSTRUCTION, params: { obstruction }, description: 'Add obstruction' }
}

const addObstructionHandler: CommandHandler<Project, AddObstructionParams> = {
  apply(state, params) {
    state.site = {
      ...state.site,
      obstructions: [...(state.site?.obstructions ?? []), params.obstruction],
    }
  },
}

export const REMOVE_OBSTRUCTION = 'site/remove-obstruction'

export interface RemoveObstructionParams {
  id: string
}

export function removeObstruction(id: string): Command<RemoveObstructionParams> {
  return { type: REMOVE_OBSTRUCTION, params: { id }, description: 'Remove obstruction' }
}

const removeObstructionHandler: CommandHandler<Project, RemoveObstructionParams> = {
  apply(state, params) {
    const remaining = (state.site?.obstructions ?? []).filter(
      (obstruction) => obstruction.id !== params.id,
    )
    const rebuilt: Site = { ...state.site }
    // The obstructions list treats an absent value as "none", so collapse an
    // emptied list back to undefined rather than leaving a contract-violating
    // empty array.
    if (remaining.length > 0) {
      rebuilt.obstructions = remaining
    } else {
      delete rebuilt.obstructions
    }
    state.site = rebuilt
  },
}

export function registerSiteCommands(
  registry: CommandRegistry<Project, ProjectCommandMap>,
): CommandRegistry<Project, ProjectCommandMap> {
  return registry
    .registerUntyped(SET_SITE_LOCATION, setSiteLocationHandler)
    .registerUntyped(SET_SITE_NORTH_BEARING, setSiteNorthBearingHandler)
    .registerUntyped(SET_SITE_TIMEZONE, setSiteTimezoneHandler)
    .registerUntyped(SET_SITE_GRADE_ELEVATION, setSiteGradeElevationHandler)
    .registerUntyped(CLEAR_SITE_GRADE_ELEVATION, clearSiteGradeElevationHandler)
    .registerUntyped(ADD_OBSTRUCTION, addObstructionHandler)
    .registerUntyped(REMOVE_OBSTRUCTION, removeObstructionHandler)
}
