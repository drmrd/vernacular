import type { Roof } from '../../model/roof'
import type { Floor, Project } from '../../model/types'
import { isRoofPaintKey } from '../../paint/roof-paint-keys'
import { checkedRoof, requireRule } from '../../roof/roof-rules'
import type { CommandHandler } from '../command'
import type { CommandRegistry } from '../command-registry'
import { mapTargetFloor } from './map-target-floor'
import { ADD_ROOFS, REMOVE_ROOF, type AddRoofsParams, type RemoveRoofParams } from './roof-commands'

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

function withoutRoofPaint(state: Project, roofId: string): void {
  const paint = state.paint
  const keys = Object.keys(paint ?? {}).filter((key) => !isRoofPaintKey(key, roofId))
  if (paint === undefined || keys.length === Object.keys(paint).length) {
    return
  }
  state.paint =
    keys.length > 0 ? Object.fromEntries(keys.map((key) => [key, paint[key]!])) : undefined
}

// The roof's paint keys go with it, so one undo restores both.
const removeRoofHandler: CommandHandler<Project, RemoveRoofParams> = {
  apply(state, params) {
    requireFloor(state, params.floorId)
    const floor = state.floors.find((candidate) => candidate.id === params.floorId)
    const roofs = floor?.roofs ?? []
    requireRule(
      roofs.some((roof) => roof.id === params.roofId),
      `Roof ${params.roofId} is not on floor ${params.floorId}`,
    )
    mapTargetFloor(state, params.floorId, (target) => {
      const remaining = roofs.filter((roof) => roof.id !== params.roofId)
      const next: Floor = { ...target, roofs: remaining }
      if (remaining.length === 0) {
        delete next.roofs
      }
      return next
    })
    withoutRoofPaint(state, params.roofId)
  },
}

export function registerRoofCommands(registry: CommandRegistry<Project>): CommandRegistry<Project> {
  return registry.register(ADD_ROOFS, addRoofsHandler).register(REMOVE_ROOF, removeRoofHandler)
}
