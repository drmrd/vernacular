import { SUPPORTED_EXTENT_MM } from '../../geometry/tolerance'
import type { Roof } from '../../model/roof'
import type { Project } from '../../model/types'
import { checkedRoof } from '../../roof/roof-rules'
import type { CommandHandler } from '../command'
import type { CommandRegistry } from '../command-registry'
import { mapTargetFloor } from './map-target-floor'
import { ADD_ROOFS, type AddRoofsParams } from './roof-commands'

function requireRule(holds: boolean, message: string): void {
  if (!holds) throw new Error(message)
}

function requireWithinSupportedExtent(roof: Roof): void {
  const reach = Math.max(roof.overhang, roof.rakeOverhang)
  const limit = SUPPORTED_EXTENT_MM
  requireRule(
    roof.outline.every(
      ({ start }) => Math.abs(start.x) + reach <= limit && Math.abs(start.y) + reach <= limit,
    ),
    `Roof ${roof.id} leaves the supported extent of ${limit} mm`,
  )
}

function checkedNewRoofs(state: Project, params: AddRoofsParams): Roof[] {
  requireRule(
    state.floors.some((floor) => floor.id === params.floorId),
    `Floor ${params.floorId} does not exist`,
  )
  requireRule(params.roofs.length > 0, 'Add at least one roof')
  const roofs = params.roofs.map(checkedRoof)
  roofs.forEach(requireWithinSupportedExtent)
  const existingIds = new Set(state.floors.flatMap((floor) => floor.roofs ?? []).map((r) => r.id))
  const newIds = new Set(roofs.map((roof) => roof.id))
  requireRule(newIds.size === roofs.length, 'A roof id appears twice in one command')
  requireRule(
    roofs.every((roof) => !existingIds.has(roof.id)),
    'A roof id is already on a floor',
  )
  return roofs
}

// Reassigns the whole `floors` slice so the inverse-capture proxy records the change; a floor that
// had no `roofs` key loses it again on undo.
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
