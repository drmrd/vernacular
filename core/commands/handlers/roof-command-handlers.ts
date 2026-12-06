import { SUPPORTED_EXTENT_MM } from '../../geometry/tolerance'
import type { Roof } from '../../model/roof'
import type { Project } from '../../model/types'
import { checkedRoof, requireRule } from '../../roof/roof-rules'
import type { CommandHandler } from '../command'
import type { CommandRegistry } from '../command-registry'
import { mapTargetFloor } from './map-target-floor'
import { ADD_ROOFS, type AddRoofsParams } from './roof-commands'

function requireWithinSupportedExtent(roof: Roof): void {
  const reach = Math.max(roof.overhang, roof.rakeOverhang)
  requireRule(
    roof.outline.every(
      ({ start }) =>
        Math.abs(start.x) + reach <= SUPPORTED_EXTENT_MM &&
        Math.abs(start.y) + reach <= SUPPORTED_EXTENT_MM,
    ),
    `Roof ${roof.id} leaves the supported extent of ${SUPPORTED_EXTENT_MM} mm`,
  )
}

function firstDuplicate(ids: readonly string[]): string | undefined {
  return ids.find((id, index) => ids.indexOf(id) !== index)
}

function requireFloor(state: Project, floorId: string): void {
  requireRule(
    state.floors.some((floor) => floor.id === floorId),
    `Floor ${floorId} does not exist`,
  )
}

function requireNoRoofIdTaken(state: Project, roofs: readonly Roof[]): void {
  const duplicate = firstDuplicate(roofs.map((roof) => roof.id))
  requireRule(duplicate === undefined, `Roof id ${duplicate} appears twice in one command`)
  for (const floor of state.floors) {
    const taken = roofs.find((roof) => floor.roofs?.some((existing) => existing.id === roof.id))
    requireRule(taken === undefined, `Roof id ${taken?.id} is already on floor ${floor.id}`)
  }
}

function checkedNewRoofs(state: Project, params: AddRoofsParams): Roof[] {
  requireFloor(state, params.floorId)
  requireRule(params.roofs.length > 0, 'An add-roofs command needs at least one roof')
  const roofs = params.roofs.map(checkedRoof)
  roofs.forEach(requireWithinSupportedExtent)
  requireNoRoofIdTaken(state, roofs)
  return roofs
}

// A floor that had no `roofs` key loses it again on undo.
const addRoofsHandler: CommandHandler<Project, AddRoofsParams> = {
  apply(state, params) {
    const roofs = checkedNewRoofs(state, params)
    mapTargetFloor(state, params.floorId, (floor) => ({
      ...floor,
      roofs: [...(floor.roofs ?? []), ...roofs],
    }))
  },
}

export function registerRoofCommands(registry: CommandRegistry<Project>): CommandRegistry<Project> {
  return registry.register(ADD_ROOFS, addRoofsHandler)
}
