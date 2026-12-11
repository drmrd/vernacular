import type { Porch, PorchEdge } from '../../model/porch'
import type { Command } from '../command'
import { coalesceMatchingParams } from './coalesce-matching-params'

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

export function setPorchOutline(
  floorId: string,
  porchId: string,
  outline: PorchEdge[],
): Command<SetPorchOutlineParams> {
  return {
    type: SET_PORCH_OUTLINE,
    params: { floorId, porchId, outline },
    description: 'Set porch outline',
    coalesceWith: coalesceMatchingParams({ floorId, porchId }, () =>
      setPorchOutline(floorId, porchId, outline),
    ),
  }
}

export const SET_PORCH_PARAMETERS = 'floor/set-porch-parameters'

export type PorchParameters = Pick<
  Porch,
  'deckDrop' | 'plateHeight' | 'wallTie' | 'supports' | 'railing' | 'roof'
>

export interface SetPorchParametersParams {
  floorId: string
  porchId: string
  parameters: PorchParameters
}

export function setPorchParameters(
  floorId: string,
  porchId: string,
  parameters: PorchParameters,
): Command<SetPorchParametersParams> {
  return {
    type: SET_PORCH_PARAMETERS,
    params: { floorId, porchId, parameters },
    description: 'Set porch parameters',
    coalesceWith: coalesceMatchingParams({ floorId, porchId }, () =>
      setPorchParameters(floorId, porchId, parameters),
    ),
  }
}
