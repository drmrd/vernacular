import type { Roof } from '../../model/roof'
import type { Floor, Project } from '../../model/types'
import { isRoofPaintKey } from '../../paint/roof-paint-keys'
import { requireRule } from '../../model/require-rule'
import { checkedRoof } from '../../roof/roof-rules'
import type { CommandHandler } from '../command'
import type { CommandRegistry } from '../command-registry'
import { mapTargetFloor } from './map-target-floor'
import {
  ADD_ROOFS,
  REMOVE_ROOF,
  SET_ROOF_EDGE_KIND,
  SET_ROOF_OUTLINE,
  SET_ROOF_PARAMETERS,
  type AddRoofsParams,
  type RemoveRoofParams,
  type RoofParameters,
  type SetRoofEdgeKindParams,
  type SetRoofOutlineParams,
  type SetRoofParametersParams,
} from './roof-commands'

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
    const porchClash = roofs.find((roof) => floor.porches?.some((porch) => porch.id === roof.id))
    requireRule(
      porchClash === undefined,
      `Roof id ${porchClash?.id} is already a porch on floor ${floor.id}`,
    )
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

function removeRoofPaint(state: Project, roofId: string): void {
  if (state.paint === undefined) {
    return
  }
  const kept = Object.entries(state.paint).filter(([key]) => !isRoofPaintKey(key, roofId))
  if (kept.length === Object.keys(state.paint).length) {
    return
  }
  // The paint field treats an absent map as "none", so an emptied map collapses to undefined.
  state.paint = kept.length > 0 ? Object.fromEntries(kept) : undefined
}

function requireRoofOnFloor(state: Project, floorId: string, roofId: string): void {
  requireFloor(state, floorId)
  const floor = state.floors.find((candidate) => candidate.id === floorId)
  requireRule(
    floor?.roofs?.some((roof) => roof.id === roofId) === true,
    `Roof ${roofId} is not on floor ${floorId}`,
  )
}

function withoutRoof(floor: Floor, roofId: string): Floor {
  const { roofs = [], ...rest } = floor
  const remaining = roofs.filter((roof) => roof.id !== roofId)
  return remaining.length > 0 ? { ...rest, roofs: remaining } : rest
}

// The roof's paint keys go with it, so one undo restores both.
const removeRoofHandler: CommandHandler<Project, RemoveRoofParams> = {
  apply(state, params) {
    requireRoofOnFloor(state, params.floorId, params.roofId)
    mapTargetFloor(state, params.floorId, (floor) => withoutRoof(floor, params.roofId))
    removeRoofPaint(state, params.roofId)
  },
}

function withRoofChanged(floor: Floor, roofId: string, change: (roof: Roof) => Roof): Floor {
  return {
    ...floor,
    roofs: (floor.roofs ?? []).map((roof) => (roof.id === roofId ? change(roof) : roof)),
  }
}

// Paint keys of an edge that left the outline stay, so an edit never changes `state.paint`.
const setRoofOutlineHandler: CommandHandler<Project, SetRoofOutlineParams> = {
  apply(state, params) {
    requireRoofOnFloor(state, params.floorId, params.roofId)
    mapTargetFloor(state, params.floorId, (floor) =>
      withRoofChanged(floor, params.roofId, (roof) =>
        checkedRoof({ ...roof, outline: params.outline }),
      ),
    )
  },
}

function withEdgeKinds(roof: Roof, kinds: SetRoofEdgeKindParams['kinds']): Roof {
  const unknown = Object.keys(kinds).find((id) => !roof.outline.some((edge) => edge.id === id))
  requireRule(unknown === undefined, `Roof ${roof.id} has no edge ${unknown}`)
  return checkedRoof({
    ...roof,
    outline: roof.outline.map((edge) => {
      const kind = Object.hasOwn(kinds, edge.id) ? kinds[edge.id] : undefined
      return kind === undefined ? edge : { ...edge, kind }
    }),
  })
}

const setRoofEdgeKindHandler: CommandHandler<Project, SetRoofEdgeKindParams> = {
  apply(state, params) {
    requireRoofOnFloor(state, params.floorId, params.roofId)
    requireRule(Object.keys(params.kinds).length > 0, 'A set-roof-edge-kind command needs an edge')
    mapTargetFloor(state, params.floorId, (floor) =>
      withRoofChanged(floor, params.roofId, (roof) => withEdgeKinds(roof, params.kinds)),
    )
  },
}

// Copies only the four named parameters, because a wider object (a whole roof) is assignable to
// RoofParameters. Parameters with no plateHeight mean "the floor's wall height", so the old key
// must not survive.
function withParameters(roof: Roof, parameters: RoofParameters): Roof {
  const { pitch, overhang, rakeOverhang, plateHeight } = parameters
  const next: Roof = { ...roof, pitch, overhang, rakeOverhang }
  if (plateHeight === undefined) delete next.plateHeight
  else next.plateHeight = plateHeight
  return next
}

const setRoofParametersHandler: CommandHandler<Project, SetRoofParametersParams> = {
  apply(state, params) {
    requireRoofOnFloor(state, params.floorId, params.roofId)
    mapTargetFloor(state, params.floorId, (floor) =>
      withRoofChanged(floor, params.roofId, (roof) =>
        checkedRoof(withParameters(roof, params.parameters)),
      ),
    )
  },
}

export function registerRoofCommands(registry: CommandRegistry<Project>): CommandRegistry<Project> {
  return registry
    .register(ADD_ROOFS, addRoofsHandler)
    .register(REMOVE_ROOF, removeRoofHandler)
    .register(SET_ROOF_OUTLINE, setRoofOutlineHandler)
    .register(SET_ROOF_EDGE_KIND, setRoofEdgeKindHandler)
    .register(SET_ROOF_PARAMETERS, setRoofParametersHandler)
}
