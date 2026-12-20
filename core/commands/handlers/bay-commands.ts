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

/** The bay commands of the project map. */
export interface BayCommands {
  [ADD_BAY]: AddBayParams
}
