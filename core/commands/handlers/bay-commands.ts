import type { FacetWindowChange } from '../../bay/bay-facet-windows'
import type { Bay } from '../../model/bay'
import type { CommandOf, LegacyCoalescing } from '../command'
import { coalesceMatchingParams } from './coalesce-matching-params'

export const ADD_BAY = 'floor/add-bay'

export interface AddBayParams {
  floorId: string
  bay: Bay
}

export function addBay(floorId: string, bay: Bay): CommandOf<BayCommands, typeof ADD_BAY> {
  return {
    type: ADD_BAY,
    params: { floorId, bay },
    description: 'Add bay',
  }
}

export const SET_BAY = 'floor/set-bay'

type OptionalBayValue =
  | 'sideAngle'
  | 'endSideAngle'
  | 'segments'
  | 'support'
  | 'headHeight'
  | 'wallThickness'
  | 'glazing'

/** New values of a bay. `null` removes an optional value. */
export type BayChanges = Partial<Pick<Bay, 'side' | 'width' | 'depth'>> & {
  [Key in OptionalBayValue]?: NonNullable<Bay[Key]> | null
}

export interface SetBayParams {
  floorId: string
  bayId: string
  changes: BayChanges
}

export function setBay(
  floorId: string,
  bayId: string,
  changes: BayChanges,
): CommandOf<BayCommands, typeof SET_BAY> {
  return {
    type: SET_BAY,
    params: { floorId, bayId, changes },
    description: 'Change bay',
  }
}

export const MOVE_BAY = 'floor/move-bay'

export interface MoveBayParams {
  floorId: string
  bayId: string
  position: number
}

export function moveBay(
  floorId: string,
  bayId: string,
  position: number,
): CommandOf<BayCommands, typeof MOVE_BAY> & LegacyCoalescing {
  return {
    type: MOVE_BAY,
    params: { floorId, bayId, position },
    description: 'Move bay',
    coalesceWith: coalesceMatchingParams({ floorId, bayId }, () =>
      moveBay(floorId, bayId, position),
    ),
  }
}

export const SET_BAY_FACET_WINDOWS = 'floor/set-bay-facet-windows'

export interface SetBayFacetWindowsParams {
  floorId: string
  bayId: string
  facets: FacetWindowChange[]
}

export function setBayFacetWindows(
  floorId: string,
  bayId: string,
  facets: FacetWindowChange[],
): CommandOf<BayCommands, typeof SET_BAY_FACET_WINDOWS> {
  return {
    type: SET_BAY_FACET_WINDOWS,
    params: { floorId, bayId, facets },
    description: 'Change bay windows',
  }
}

export const SET_BAY_TYPE = 'floor/set-bay-type'

export interface SetBayTypeParams {
  floorId: string
  bayId: string
  type: string
}

export function setBayType(
  floorId: string,
  bayId: string,
  type: string,
): CommandOf<BayCommands, typeof SET_BAY_TYPE> {
  return {
    type: SET_BAY_TYPE,
    params: { floorId, bayId, type },
    description: 'Change bay type',
  }
}

/** The bay commands of the project map. */
export interface BayCommands {
  [ADD_BAY]: AddBayParams
  [SET_BAY]: SetBayParams
  [MOVE_BAY]: MoveBayParams
  [SET_BAY_FACET_WINDOWS]: SetBayFacetWindowsParams
  [SET_BAY_TYPE]: SetBayTypeParams
}
