import type { Porch, PorchEdge } from '../../model/porch'
import type { Command } from '../command'

export const ADD_PORCH = 'floor/add-porch'

export interface AddPorchParams {
  floorId: string
  porch: Porch
}

export function addPorch(floorId: string, porch: Porch): Command<AddPorchParams> {
  return {
    type: ADD_PORCH,
    params: { floorId, porch },
    description: 'Add porch',
  }
}

export const REMOVE_PORCH = 'floor/remove-porch'

export interface RemovePorchParams {
  floorId: string
  porchId: string
}

export function removePorch(floorId: string, porchId: string): Command<RemovePorchParams> {
  return {
    type: REMOVE_PORCH,
    params: { floorId, porchId },
    description: 'Remove porch',
  }
}

export const SET_PORCH_OUTLINE = 'floor/set-porch-outline'

export interface SetPorchOutlineParams {
  floorId: string
  porchId: string
  outline: PorchEdge[]
}

// Merges an outline edit with the immediately preceding one on the same porch, so one drag is
// one undo step. The rebuild runs only while coalescing, never at construction time.
function coalesceSamePorch(floorId: string, porchId: string, outline: PorchEdge[]) {
  return (previous: Command) => {
    if (previous.type !== SET_PORCH_OUTLINE) return null
    const before = previous.params as SetPorchOutlineParams
    return before.floorId === floorId && before.porchId === porchId
      ? setPorchOutline(floorId, porchId, outline)
      : null
  }
}

export function setPorchOutline(
  floorId: string,
  porchId: string,
  outline: PorchEdge[],
): Command<SetPorchOutlineParams> {
  return {
    type: SET_PORCH_OUTLINE,
    params: { floorId, porchId, outline },
    description: 'Set porch outline',
    coalesceWith: coalesceSamePorch(floorId, porchId, outline),
  }
}
