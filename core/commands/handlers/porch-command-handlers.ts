import type { Floor, Project } from '../../model/types'
import { requireRule } from '../../model/require-rule'
import { PORCH_BEAM_DEPTH_MM } from '../../porch/porch-dimensions'
import { checkedPorch } from '../../porch/porch-rules'
import type { Porch } from '../../model/porch'
import type { CommandHandler } from '../command'
import type { CommandRegistry } from '../command-registry'
import { mapTargetFloor } from './map-target-floor'
import { ADD_PORCH, type AddPorchParams } from './porch-commands'

function requireFloor(state: Project, floorId: string): Floor {
  const floor = state.floors.find((candidate) => candidate.id === floorId)
  requireRule(floor !== undefined, `Floor ${floorId} does not exist`)
  return floor as Floor
}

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
  const pierTop = porch.supports.pierHeight - porch.deckDrop
  const beamBottom = (porch.plateHeight ?? floor.defaultCeilingHeight) - PORCH_BEAM_DEPTH_MM
  requireRule(pierTop < beamBottom, 'Porch pier top is at or above the bottom of the porch beam')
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
