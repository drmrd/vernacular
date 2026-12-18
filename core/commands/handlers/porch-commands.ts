import type { Porch, PorchEdge, PorchParameters, PorchSteps } from '../../model/porch'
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
  /** Replaces the stored flights; positions run along the new outline wound counterclockwise (as `stepsFittedTo` returns), not the outline as sent. */
  steps?: PorchSteps[]
}

function outlineCommand(
  floorId: string,
  porchId: string,
  payload: { outline: PorchEdge[]; steps?: PorchSteps[] },
): Command<SetPorchOutlineParams> {
  const coalesceOntoMatching = coalesceMatchingParams({ floorId, porchId }, () =>
    outlineCommand(floorId, porchId, payload),
  )
  return {
    type: SET_PORCH_OUTLINE,
    params: { floorId, porchId, ...payload },
    description: 'Set porch outline',
    coalesceWith: (previous) => {
      const previousCarriesSteps =
        (previous.params as Partial<SetPorchOutlineParams> | null | undefined)?.steps !== undefined
      return payload.steps === undefined && previousCarriesSteps
        ? null
        : coalesceOntoMatching(previous)
    },
  }
}

export function setPorchOutline(
  floorId: string,
  porchId: string,
  outline: PorchEdge[],
): Command<SetPorchOutlineParams> {
  return outlineCommand(floorId, porchId, { outline })
}

export function setPorchOutlineAndSteps(
  floorId: string,
  porchId: string,
  payload: { outline: PorchEdge[]; steps: PorchSteps[] },
): Command<SetPorchOutlineParams> {
  return outlineCommand(floorId, porchId, payload)
}

export const SET_PORCH_PARAMETERS = 'floor/set-porch-parameters'

export type { PorchParameters }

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

export const SET_PORCH_STEPS = 'floor/set-porch-steps'

export interface SetPorchStepsParams {
  floorId: string
  porchId: string
  steps: PorchSteps[]
}

export function setPorchSteps(
  floorId: string,
  porchId: string,
  steps: PorchSteps[],
): Command<SetPorchStepsParams> {
  return {
    type: SET_PORCH_STEPS,
    params: { floorId, porchId, steps },
    description: 'Set porch steps',
    coalesceWith: coalesceMatchingParams({ floorId, porchId }, () =>
      setPorchSteps(floorId, porchId, steps),
    ),
  }
}

export const ADD_PORCH_STEPS = 'floor/add-porch-steps'

export interface AddPorchStepsParams {
  floorId: string
  porchId: string
  steps: PorchSteps
}

export function addPorchSteps(
  floorId: string,
  porchId: string,
  steps: PorchSteps,
): Command<AddPorchStepsParams> {
  return {
    type: ADD_PORCH_STEPS,
    params: { floorId, porchId, steps },
    description: 'Add porch steps',
  }
}

export const REMOVE_PORCH_STEPS = 'floor/remove-porch-steps'

export interface RemovePorchStepsParams {
  floorId: string
  porchId: string
  stepsId: string
}

export function removePorchSteps(
  floorId: string,
  porchId: string,
  stepsId: string,
): Command<RemovePorchStepsParams> {
  return {
    type: REMOVE_PORCH_STEPS,
    params: { floorId, porchId, stepsId },
    description: 'Remove porch steps',
  }
}
