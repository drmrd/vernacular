import type { Porch } from '../../model/porch'
import { requireRule } from '../../model/require-rule'
import type { Floor, Project } from '../../model/types'
import { isPorchPaintKey } from '../../paint/porch-paint-keys'
import { porchBeamBottom, porchPierTop } from '../../porch/porch-dimensions'
import { woundStoredPorch } from '../../porch/porch-winding'
import {
  checkedPorch,
  porchWithOutline,
  porchWithOutlineAndSteps,
  porchWithParameters,
  porchWithSteps,
} from '../../porch/porch-rules'
import type { CommandHandler } from '../command'
import type { CommandRegistrar } from '../command-registry'
import { mapTargetFloor } from './map-target-floor'
import {
  ADD_PORCH,
  ADD_PORCH_STEPS,
  REMOVE_PORCH,
  REMOVE_PORCH_STEPS,
  SET_PORCH_OUTLINE,
  SET_PORCH_PARAMETERS,
  SET_PORCH_ROOF_FORM,
  SET_PORCH_STEPS,
  type AddPorchParams,
  type AddPorchStepsParams,
  type RemovePorchParams,
  type RemovePorchStepsParams,
  type SetPorchOutlineParams,
  type SetPorchParametersParams,
  type SetPorchRoofFormParams,
  type SetPorchStepsParams,
  type PorchCommands,
} from './porch-commands'
import { removePaintKeys } from './remove-paint-keys'
import { requireFloor } from './require-floor'

// A porch's roof body takes the porch's id, so roof ids and porch ids share one space per building.
function requireNoPorchIdTaken(state: Project, porchId: string): void {
  for (const floor of state.floors) {
    requireRule(
      !floor.porches?.some((existing) => existing.id === porchId),
      'porch/id-taken',
      `Porch id ${porchId} is already on floor ${floor.id}`,
    )
    requireRule(
      !floor.roofs?.some((roof) => roof.id === porchId),
      'porch/id-taken',
      `Porch id ${porchId} is already a roof on floor ${floor.id}`,
    )
  }
}

// Pier top and beam bottom both measure from the floor's finished floor, so the elevation cancels.
function requirePierBelowBeam(floor: Floor, porch: Porch): void {
  if (porch.supports === undefined) return
  const pierTop = porchPierTop(porch.supports.pierHeight, porch)
  requireRule(
    pierTop < porchBeamBottom(porch, floor),
    'porch/pier-below-beam',
    'Porch pier top is at or above the bottom of the porch beam',
  )
}

// A floor that had no `porches` key loses it again on undo.
const addPorchHandler: CommandHandler<Project, AddPorchParams> = {
  apply(state, params) {
    const floor = requireFloor(state, params.floorId)
    const porch = checkedPorch(params.porch)
    requireNoPorchIdTaken(state, porch.id)
    requirePierBelowBeam(floor, porch)
    mapTargetFloor(state, params.floorId, (target) => ({
      ...target,
      porches: [...(target.porches ?? []), porch],
    }))
  },
}

function requirePorchOnFloor(state: Project, floorId: string, porchId: string): void {
  const floor = requireFloor(state, floorId)
  requireRule(
    floor.porches?.some((porch) => porch.id === porchId) === true,
    'porch/not-on-floor',
    `Porch ${porchId} is not on floor ${floorId}`,
  )
}

function withoutPorch(floor: Floor, porchId: string): Floor {
  const { porches = [], ...rest } = floor
  const remaining = porches.filter((porch) => porch.id !== porchId)
  return remaining.length > 0 ? { ...rest, porches: remaining } : rest
}

// The porch's paint keys go with it, so one undo restores both.
const removePorchHandler: CommandHandler<Project, RemovePorchParams> = {
  apply(state, params) {
    requirePorchOnFloor(state, params.floorId, params.porchId)
    mapTargetFloor(state, params.floorId, (floor) => withoutPorch(floor, params.porchId))
    removePaintKeys(state, (key) => isPorchPaintKey(key, params.porchId))
  },
}

function replacePorchOnFloor(
  state: Project,
  { floorId, porchId }: { floorId: string; porchId: string },
  rebuild: (porch: Porch, floor: Floor) => Porch,
): void {
  requirePorchOnFloor(state, floorId, porchId)
  mapTargetFloor(state, floorId, (floor) => ({
    ...floor,
    porches: (floor.porches ?? []).map((porch) =>
      porch.id === porchId ? rebuild(porch, floor) : porch,
    ),
  }))
}

// Paint keys of edges that leave the outline stay, as roof edits do, so an undo or a later edge
// with the same id gets its paint back. Only removing the porch cleans them.
const setPorchOutlineHandler: CommandHandler<Project, SetPorchOutlineParams> = {
  apply(state, params) {
    const { outline, steps } = params
    replacePorchOnFloor(state, params, (porch) =>
      steps === undefined
        ? porchWithOutline(porch, outline)
        : porchWithOutlineAndSteps(porch, outline, steps),
    )
  },
}

const setPorchParametersHandler: CommandHandler<Project, SetPorchParametersParams> = {
  apply(state, params) {
    replacePorchOnFloor(state, params, (porch, floor) => {
      const updated = porchWithParameters(porch, params.parameters)
      requirePierBelowBeam(floor, updated)
      return updated
    })
  },
}

// The roof and the outline change together, so the porch rules check the porch once with both.
const setPorchRoofFormHandler: CommandHandler<Project, SetPorchRoofFormParams> = {
  apply(state, params) {
    replacePorchOnFloor(state, params, (porch) =>
      porchWithOutline({ ...porch, roof: params.roof }, params.outline),
    )
  },
}

const setPorchStepsHandler: CommandHandler<Project, SetPorchStepsParams> = {
  apply(state, params) {
    replacePorchOnFloor(state, params, (porch) => porchWithSteps(porch, params.steps))
  },
}

function hasFlight(porch: Porch, stepsId: string): boolean {
  return porch.steps.some((flight) => flight.id === stepsId)
}

const addPorchStepsHandler: CommandHandler<Project, AddPorchStepsParams> = {
  apply(state, params) {
    replacePorchOnFloor(state, params, (porch) => {
      requireRule(
        !hasFlight(porch, params.steps.id),
        'porch/steps-id-taken',
        `Porch ${porch.id} already has steps ${params.steps.id}`,
      )
      return porchWithSteps(porch, [...woundStoredPorch(porch).steps, params.steps])
    })
  },
}

const removePorchStepsHandler: CommandHandler<Project, RemovePorchStepsParams> = {
  apply(state, params) {
    replacePorchOnFloor(state, params, (porch) => {
      requireRule(
        hasFlight(porch, params.stepsId),
        'porch/no-such-steps',
        `Porch ${porch.id} has no steps ${params.stepsId}`,
      )
      return porchWithSteps(
        porch,
        woundStoredPorch(porch).steps.filter((flight) => flight.id !== params.stepsId),
      )
    })
  },
}

export function registerPorchCommands(registry: CommandRegistrar<Project, PorchCommands>): void {
  registry.register(ADD_PORCH, addPorchHandler)
  registry.register(REMOVE_PORCH, removePorchHandler)
  registry.register(ADD_PORCH_STEPS, addPorchStepsHandler)
  registry.register(REMOVE_PORCH_STEPS, removePorchStepsHandler)
  registry.register(SET_PORCH_OUTLINE, setPorchOutlineHandler)
  registry.register(SET_PORCH_PARAMETERS, setPorchParametersHandler)
  registry.register(SET_PORCH_ROOF_FORM, setPorchRoofFormHandler)
  registry.register(SET_PORCH_STEPS, setPorchStepsHandler)
}
