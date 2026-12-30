import type { LatLong, Obstruction, Site } from '../../model/site'
import type { Project } from '../../model/types'
import {
  requireGroundLevel,
  requireNorthBearing,
  requireSiteLocation,
  requireSiteTimezone,
} from '../../model/site-rules'
import type { CommandHandler, CommandOf } from '../command'
import type { CommandRegistrar } from '../command-registry'

function siteWithout(site: Site, key: 'timezone' | 'gradeElevation'): Site {
  const rebuilt: Site = { ...site }
  delete rebuilt[key]
  return rebuilt
}

export const SET_SITE_LOCATION = 'site/set-location'

export interface SetSiteLocationParams {
  latLong: LatLong
}

export function setSiteLocation(
  latLong: LatLong,
): CommandOf<SiteCommands, typeof SET_SITE_LOCATION> {
  return { type: SET_SITE_LOCATION, params: { latLong }, description: 'Set site location' }
}

const setSiteLocationHandler: CommandHandler<Project, SetSiteLocationParams> = {
  apply(state, params) {
    requireSiteLocation(params.latLong, state.site?.latLong)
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

export function setSiteNorthBearing(
  northBearing: number,
): CommandOf<SiteCommands, typeof SET_SITE_NORTH_BEARING> {
  return {
    type: SET_SITE_NORTH_BEARING,
    params: { northBearing },
    description: 'Set site north bearing',
  }
}

const setSiteNorthBearingHandler: CommandHandler<Project, SetSiteNorthBearingParams> = {
  apply(state, params) {
    requireNorthBearing(params.northBearing)
    state.site = { ...state.site, northBearing: params.northBearing }
  },
}

export const SET_SITE_TIMEZONE = 'site/set-timezone'

export interface SetSiteTimezoneParams {
  timezone: string
}

export function setSiteTimezone(
  timezone: string,
): CommandOf<SiteCommands, typeof SET_SITE_TIMEZONE> {
  return { type: SET_SITE_TIMEZONE, params: { timezone }, description: 'Set site timezone' }
}

const setSiteTimezoneHandler: CommandHandler<Project, SetSiteTimezoneParams> = {
  apply(state, params) {
    requireSiteTimezone(params.timezone)
    const timezone = params.timezone.trim()
    if (timezone !== '') {
      state.site = { ...state.site, timezone }
      return
    }
    if (state.site?.timezone === undefined) return
    state.site = siteWithout(state.site, 'timezone')
  },
}

export const SET_SITE_GRADE_ELEVATION = 'site/set-grade-elevation'

export interface SetSiteGradeElevationParams {
  gradeElevation: number
}

export function setSiteGradeElevation(
  gradeElevation: number,
): CommandOf<SiteCommands, typeof SET_SITE_GRADE_ELEVATION> {
  return {
    type: SET_SITE_GRADE_ELEVATION,
    params: { gradeElevation },
    description: 'Set site ground level',
  }
}

const setSiteGradeElevationHandler: CommandHandler<Project, SetSiteGradeElevationParams> = {
  apply(state, params) {
    requireGroundLevel(params.gradeElevation)
    state.site = { ...state.site, gradeElevation: params.gradeElevation }
  },
}

export const CLEAR_SITE_GRADE_ELEVATION = 'site/clear-grade-elevation'

export function clearSiteGradeElevation(): CommandOf<
  SiteCommands,
  typeof CLEAR_SITE_GRADE_ELEVATION
> {
  return {
    type: CLEAR_SITE_GRADE_ELEVATION,
    params: {},
    description: 'Clear site ground level',
  }
}

const clearSiteGradeElevationHandler: CommandHandler<Project, Record<string, never>> = {
  apply(state) {
    if (!state.site) return
    state.site = siteWithout(state.site, 'gradeElevation')
  },
}

export const ADD_OBSTRUCTION = 'site/add-obstruction'

export interface AddObstructionParams {
  obstruction: Obstruction
}

export function addObstruction(
  obstruction: Obstruction,
): CommandOf<SiteCommands, typeof ADD_OBSTRUCTION> {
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

export function removeObstruction(id: string): CommandOf<SiteCommands, typeof REMOVE_OBSTRUCTION> {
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

export interface SiteCommands {
  [SET_SITE_LOCATION]: SetSiteLocationParams
  [SET_SITE_NORTH_BEARING]: SetSiteNorthBearingParams
  [SET_SITE_TIMEZONE]: SetSiteTimezoneParams
  [SET_SITE_GRADE_ELEVATION]: SetSiteGradeElevationParams
  [CLEAR_SITE_GRADE_ELEVATION]: Record<string, never>
  [ADD_OBSTRUCTION]: AddObstructionParams
  [REMOVE_OBSTRUCTION]: RemoveObstructionParams
}

export function registerSiteCommands(registry: CommandRegistrar<Project, SiteCommands>): void {
  registry.register(SET_SITE_LOCATION, setSiteLocationHandler)
  registry.register(SET_SITE_NORTH_BEARING, setSiteNorthBearingHandler)
  registry.register(SET_SITE_TIMEZONE, setSiteTimezoneHandler)
  registry.register(SET_SITE_GRADE_ELEVATION, setSiteGradeElevationHandler)
  registry.register(CLEAR_SITE_GRADE_ELEVATION, clearSiteGradeElevationHandler)
  registry.register(ADD_OBSTRUCTION, addObstructionHandler)
  registry.register(REMOVE_OBSTRUCTION, removeObstructionHandler)
}
