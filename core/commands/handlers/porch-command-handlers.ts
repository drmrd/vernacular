import type { Porch } from '../../model/porch'
import { requireRule } from '../../model/require-rule'
import { requireNoPorchIdTaken } from '../../model/taken-ids'
import type { Floor, Project } from '../../model/types'
import { isPorchPaintKey } from '../../paint/porch-paint-keys'
import { porchContextOf } from '../../porch/porch-context-of'
import {
  porchWithGutters,
  roofSidesOfOutline,
  withoutStrayPorchGutters,
} from '../../porch/porch-gutters'
import { woundStoredPorch } from '../../porch/porch-winding'
import {
  checkedPorch,
  porchWithOutline,
  porchWithOutlineAndSteps,
  porchWithParameters,
  porchWithSteps,
  requirePierBelowBeam,
} from '../../porch/porch-rules'
import { porchWithStepsBesideHouse } from '../../porch/steps-set-beside-house'
import { checkGutterSize } from '../../roof/roof-rules'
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
  SET_PORCH_ROOF_GUTTERS,
  SET_PORCH_STEPS,
  type AddPorchParams,
  type AddPorchStepsParams,
  type RemovePorchParams,
  type RemovePorchStepsParams,
  type SetPorchOutlineParams,
  type SetPorchParametersParams,
  type SetPorchRoofFormParams,
  type SetPorchRoofGuttersParams,
  type SetPorchStepsParams,
  type PorchCommands,
} from './porch-commands'
import { removePaintKeys } from './remove-paint-keys'
import { requireFloor } from './require-floor'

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
    const { steps } = params
    const outline = withoutStrayPorchGutters(params.outline)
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
      porchWithOutline({ ...porch, roof: params.roof }, withoutStrayPorchGutters(params.outline)),
    )
  },
}

// The size is checked here too, because a porch whose roof is off has no roof body to check it.
function checkGuttersOfSides(porch: Porch, gutters: SetPorchRoofGuttersParams['gutters']): void {
  const sides = roofSidesOfOutline(porch)
  for (const [sideId, gutter] of Object.entries(gutters)) {
    const side = sides.find(({ edgeIds }) => edgeIds[0] === sideId)
    requireRule(
      side !== undefined,
      'porch/no-such-roof-side',
      `Porch ${porch.id} has no roof side ${sideId}`,
    )
    if (gutter === null) continue
    requireRule(side?.kind === 'eave', 'roof/gutter-on-eave', 'Only an eave can have a gutter')
    checkGutterSize(gutter)
  }
}

// Stray gutters go after the write, which also gives the gutter to a later edge of the side that is
// no eave.
const setPorchRoofGuttersHandler: CommandHandler<Project, SetPorchRoofGuttersParams> = {
  apply(state, params) {
    const { gutters } = params
    replacePorchOnFloor(state, params, (porch) => {
      requireRule(
        Object.keys(gutters).length > 0,
        'porch/roof-gutters-empty',
        'A set-porch-roof-gutters command needs a roof side',
      )
      checkGuttersOfSides(porch, gutters)
      const updated = porchWithGutters(porch, gutters)
      return checkedPorch({ ...updated, outline: withoutStrayPorchGutters(updated.outline) })
    })
  },
}

const setPorchStepsHandler: CommandHandler<Project, SetPorchStepsParams> = {
  apply(state, params) {
    replacePorchOnFloor(state, params, (porch, floor) =>
      porchWithStepsBesideHouse(porch, params.steps, porchContextOf(state, floor)),
    )
  },
}

function hasFlight(porch: Porch, stepsId: string): boolean {
  return porch.steps.some((flight) => flight.id === stepsId)
}

const addPorchStepsHandler: CommandHandler<Project, AddPorchStepsParams> = {
  apply(state, params) {
    replacePorchOnFloor(state, params, (porch, floor) => {
      requireRule(
        !hasFlight(porch, params.steps.id),
        'porch/steps-id-taken',
        `Porch ${porch.id} already has steps ${params.steps.id}`,
      )
      return porchWithStepsBesideHouse(
        porch,
        [...woundStoredPorch(porch).steps, params.steps],
        porchContextOf(state, floor),
      )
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
  registry.register(SET_PORCH_ROOF_GUTTERS, setPorchRoofGuttersHandler)
  registry.register(SET_PORCH_STEPS, setPorchStepsHandler)
}
