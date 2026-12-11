import type { Porch } from '../../model/porch'
import { requireRule } from '../../model/require-rule'
import type { Floor, Project } from '../../model/types'
import { porchBeamBottom, porchPierTop } from '../../porch/porch-dimensions'
import { checkedPorch } from '../../porch/porch-rules'
import type { CommandHandler } from '../command'
import type { CommandRegistry } from '../command-registry'
import { mapTargetFloor } from './map-target-floor'
import { ADD_PORCH, type AddPorchParams } from './porch-commands'
import { requireFloor } from './require-floor'

// A porch's roof body takes the porch's id, so roof ids and porch ids share one space per building.
function requireNoPorchIdTaken(state: Project, porchId: string): void {
  for (const floor of state.floors) {
    requireRule(
      !floor.porches?.some((existing) => existing.id === porchId),
      `Porch id ${porchId} is already on floor ${floor.id}`,
    )
    requireRule(
      !floor.roofs?.some((roof) => roof.id === porchId),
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

export function registerPorchCommands(
  registry: CommandRegistry<Project>,
): CommandRegistry<Project> {
  return registry.register(ADD_PORCH, addPorchHandler)
}
