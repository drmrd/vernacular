import type { BayFace } from '../../bay/bay-face-measures'
import type { FacetWindowChange } from '../../bay/bay-facet-windows'
import type { Bay } from '../../model/bay'
import type { CommandOf } from '../command'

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
  | 'endDepth'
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
): CommandOf<BayCommands, typeof MOVE_BAY> {
  return {
    type: MOVE_BAY,
    params: { floorId, bayId, position },
    description: 'Move bay',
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
  /** The face at which both sides of a bay with two depths stay as deep. Absent means `outer`. */
  face?: BayFace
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

/** {@link setBayType} for a person who reads the bay at the given face. */
export function setBayTypeAtFace(
  floorId: string,
  bayId: string,
  { type, face }: Required<Pick<SetBayTypeParams, 'type' | 'face'>>,
): CommandOf<BayCommands, typeof SET_BAY_TYPE> {
  const command = setBayType(floorId, bayId, type)
  return { ...command, params: { ...command.params, face } }
}

/** The bay commands of the project map. */
export interface BayCommands {
  [ADD_BAY]: AddBayParams
  [SET_BAY]: SetBayParams
  [MOVE_BAY]: MoveBayParams
  [SET_BAY_FACET_WINDOWS]: SetBayFacetWindowsParams
  [SET_BAY_TYPE]: SetBayTypeParams
}
