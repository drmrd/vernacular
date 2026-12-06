import type { Roof } from '../../model/roof'
import type { Command } from '../command'

export const ADD_ROOFS = 'floor/add-roofs'

export interface AddRoofsParams {
  floorId: string
  roofs: Roof[]
}

export function addRoofs(floorId: string, roofs: Roof[]): Command<AddRoofsParams> {
  return {
    type: ADD_ROOFS,
    params: { floorId, roofs },
    description: roofs.length === 1 ? 'Add roof' : 'Add roofs',
  }
}

export const REMOVE_ROOF = 'floor/remove-roof'

export interface RemoveRoofParams {
  floorId: string
  roofId: string
}

export function removeRoof(floorId: string, roofId: string): Command<RemoveRoofParams> {
  return {
    type: REMOVE_ROOF,
    params: { floorId, roofId },
    description: 'Remove roof',
  }
}
