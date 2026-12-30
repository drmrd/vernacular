import type { Porch, PorchEdge, PorchParameters, PorchRoof, PorchSteps } from '../../model/porch'
import type { RoofGutter } from '../../model/roof'
import type { PorchRoofFormChange } from '../../porch/porch-roof-form'
import type { CommandOf } from '../command'

export const ADD_PORCH = 'floor/add-porch'

export interface AddPorchParams {
  floorId: string
  porch: Porch
}

export function addPorch(
  floorId: string,
  porch: Porch,
): CommandOf<PorchCommands, typeof ADD_PORCH> {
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

export function removePorch(
  floorId: string,
  porchId: string,
): CommandOf<PorchCommands, typeof REMOVE_PORCH> {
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
): CommandOf<PorchCommands, typeof SET_PORCH_OUTLINE> {
  return {
    type: SET_PORCH_OUTLINE,
    params: { floorId, porchId, ...payload },
    description: 'Set porch outline',
  }
}

export function setPorchOutline(
  floorId: string,
  porchId: string,
  outline: PorchEdge[],
): CommandOf<PorchCommands, typeof SET_PORCH_OUTLINE> {
  return outlineCommand(floorId, porchId, { outline })
}

export function setPorchOutlineAndSteps(
  floorId: string,
  porchId: string,
  payload: { outline: PorchEdge[]; steps: PorchSteps[] },
): CommandOf<PorchCommands, typeof SET_PORCH_OUTLINE> {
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
): CommandOf<PorchCommands, typeof SET_PORCH_PARAMETERS> {
  return {
    type: SET_PORCH_PARAMETERS,
    params: { floorId, porchId, parameters },
    description: 'Set porch parameters',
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
): CommandOf<PorchCommands, typeof SET_PORCH_STEPS> {
  return {
    type: SET_PORCH_STEPS,
    params: { floorId, porchId, steps },
    description: 'Set porch steps',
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
): CommandOf<PorchCommands, typeof ADD_PORCH_STEPS> {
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
): CommandOf<PorchCommands, typeof REMOVE_PORCH_STEPS> {
  return {
    type: REMOVE_PORCH_STEPS,
    params: { floorId, porchId, stepsId },
    description: 'Remove porch steps',
  }
}

export const SET_PORCH_ROOF_FORM = 'floor/set-porch-roof-form'

export interface SetPorchRoofFormParams {
  floorId: string
  porchId: string
  outline: PorchEdge[]
  roof: PorchRoof
}

export function setPorchRoofForm(
  floorId: string,
  porchId: string,
  change: PorchRoofFormChange,
): CommandOf<PorchCommands, typeof SET_PORCH_ROOF_FORM> {
  return {
    type: SET_PORCH_ROOF_FORM,
    params: { floorId, porchId, outline: change.outline, roof: change.roof },
    description: 'Set porch roof form',
  }
}

export const SET_PORCH_ROOF_GUTTERS = 'floor/set-porch-roof-gutters'

export interface SetPorchRoofGuttersParams {
  floorId: string
  porchId: string
  /** By the id of a roof side (the id of its first edge): a gutter sets or replaces, null removes. */
  gutters: Record<string, RoofGutter | null>
}

export function setPorchRoofGutters(
  floorId: string,
  porchId: string,
  gutters: Record<string, RoofGutter | null>,
): CommandOf<PorchCommands, typeof SET_PORCH_ROOF_GUTTERS> {
  return {
    type: SET_PORCH_ROOF_GUTTERS,
    params: { floorId, porchId, gutters },
    description: 'Set porch gutters',
  }
}

export interface PorchCommands {
  [ADD_PORCH]: AddPorchParams
  [REMOVE_PORCH]: RemovePorchParams
  [SET_PORCH_PARAMETERS]: SetPorchParametersParams
  [SET_PORCH_STEPS]: SetPorchStepsParams
  [ADD_PORCH_STEPS]: AddPorchStepsParams
  [REMOVE_PORCH_STEPS]: RemovePorchStepsParams
  [SET_PORCH_OUTLINE]: SetPorchOutlineParams
  [SET_PORCH_ROOF_FORM]: SetPorchRoofFormParams
  [SET_PORCH_ROOF_GUTTERS]: SetPorchRoofGuttersParams
}
