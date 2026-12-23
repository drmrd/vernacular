import type { Roof, RoofEdge, RoofEdgeKind, RoofGutter } from '../../model/roof'
import type { Floor, Project } from '../../model/types'
import { isRoofPaintKey } from '../../paint/roof-paint-keys'
import { requireRule } from '../../model/require-rule'
import { requireDistinctRoofFootprint } from '../../roof/roof-footprint'
import { checkedRoof } from '../../roof/roof-rules'
import { withoutGutter, withoutStrayGutters, withoutStrayGuttersOf } from '../../roof/stray-gutters'
import type { CommandHandler } from '../command'
import type { CommandRegistrar } from '../command-registry'
import { mapTargetFloor } from './map-target-floor'
import { removePaintKeys } from './remove-paint-keys'
import { requireFloor } from './require-floor'
import {
  ADD_ROOFS,
  REMOVE_ROOF,
  SET_ROOF_EDGE_GUTTERS,
  SET_ROOF_EDGE_KIND,
  SET_ROOF_FORM,
  SET_ROOF_OUTLINE,
  SET_ROOF_PARAMETERS,
  roofParametersOf,
  type AddRoofsParams,
  type RemoveRoofParams,
  type RoofParameters,
  type SetRoofEdgeGuttersParams,
  type SetRoofEdgeKindParams,
  type SetRoofFormParams,
  type SetRoofOutlineParams,
  type SetRoofParametersParams,
  type RoofCommands,
} from './roof-commands'

function firstDuplicate(ids: readonly string[]): string | undefined {
  return ids.find((id, index) => ids.indexOf(id) !== index)
}

// A porch's roof body takes the porch's id, so roof ids and porch ids share one space per building.
function requireNoRoofIdTaken(state: Project, roofs: readonly Roof[]): void {
  const duplicate = firstDuplicate(roofs.map((roof) => roof.id))
  requireRule(
    duplicate === undefined,
    'roof/id-taken',
    `Roof id ${duplicate} appears twice in one command`,
  )
  for (const floor of state.floors) {
    const taken = roofs.find((roof) => floor.roofs?.some((existing) => existing.id === roof.id))
    requireRule(
      taken === undefined,
      'roof/id-taken',
      `Roof id ${taken?.id} is already on floor ${floor.id}`,
    )
    const porchClash = roofs.find((roof) => floor.porches?.some((porch) => porch.id === roof.id))
    requireRule(
      porchClash === undefined,
      'roof/id-taken',
      `Roof id ${porchClash?.id} is already a porch on floor ${floor.id}`,
    )
  }
}

function checkedNewRoofs(state: Project, params: AddRoofsParams): Roof[] {
  const { roofs: standing = [] } = requireFloor(state, params.floorId)
  requireRule(
    params.roofs.length > 0,
    'roof/none-given',
    'An add-roofs command needs at least one roof',
  )
  const roofs = params.roofs.map(checkedRoof)
  requireNoRoofIdTaken(state, roofs)
  roofs.forEach((roof, index) =>
    requireDistinctRoofFootprint(roof, [...standing, ...roofs.slice(0, index)]),
  )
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

function requireRoofOnFloor(state: Project, floorId: string, roofId: string): void {
  const floor = requireFloor(state, floorId)
  requireRule(
    floor.roofs?.some((roof) => roof.id === roofId) === true,
    'roof/not-on-floor',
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
    removePaintKeys(state, (key) => isRoofPaintKey(key, params.roofId))
  },
}

// A gutter that the stored roof has on an edge that is no eave goes away with any change.
function withRoofChanged(
  floor: Floor,
  roofId: string,
  change: (roof: Roof, stored: Roof) => Roof,
): Floor {
  return {
    ...floor,
    roofs: (floor.roofs ?? []).map((stored) =>
      stored.id === roofId ? change(withoutStrayGutters(stored), stored) : stored,
    ),
  }
}

function otherRoofs(floor: Floor, roof: Roof): Roof[] {
  return (floor.roofs ?? []).filter((candidate) => candidate !== roof)
}

// Paint keys of an edge that left the outline stay, so an edit never changes `state.paint`.
const setRoofOutlineHandler: CommandHandler<Project, SetRoofOutlineParams> = {
  apply(state, params) {
    requireRoofOnFloor(state, params.floorId, params.roofId)
    mapTargetFloor(state, params.floorId, (floor) =>
      withRoofChanged(floor, params.roofId, (roof, stored) => {
        const outlined = checkedRoof({
          ...roof,
          outline: withoutStrayGuttersOf(stored, params.outline),
        })
        requireDistinctRoofFootprint(outlined, otherRoofs(floor, stored))
        return outlined
      }),
    )
  },
}

function requireEdgesOnRoof(roof: Roof, edgeIds: readonly string[]): void {
  const unknown = edgeIds.find((id) => !roof.outline.some((edge) => edge.id === id))
  requireRule(unknown === undefined, 'roof/no-such-edge', `Roof ${roof.id} has no edge ${unknown}`)
}

function withGutter(edge: RoofEdge, gutter: RoofGutter | null): RoofEdge {
  return gutter === null ? withoutGutter(edge) : { ...edge, gutter }
}

// Only an eave can have a gutter, so an edge that stops being one loses it.
function withKind(edge: RoofEdge, kind: RoofEdgeKind): RoofEdge {
  const next: RoofEdge = { ...edge, kind }
  return kind === 'eave' ? next : withoutGutter(next)
}

function withEdgeKinds(roof: Roof, kinds: SetRoofEdgeKindParams['kinds']): Roof {
  requireEdgesOnRoof(roof, Object.keys(kinds))
  return checkedRoof({
    ...roof,
    outline: roof.outline.map((edge) => {
      const kind = Object.hasOwn(kinds, edge.id) ? kinds[edge.id] : undefined
      return kind === undefined ? edge : withKind(edge, kind)
    }),
  })
}

const setRoofEdgeKindHandler: CommandHandler<Project, SetRoofEdgeKindParams> = {
  apply(state, params) {
    requireRoofOnFloor(state, params.floorId, params.roofId)
    requireRule(
      Object.keys(params.kinds).length > 0,
      'roof/edge-kinds-empty',
      'A set-roof-edge-kind command needs an edge',
    )
    mapTargetFloor(state, params.floorId, (floor) =>
      withRoofChanged(floor, params.roofId, (roof) => withEdgeKinds(roof, params.kinds)),
    )
  },
}

function withEdgeGutters(roof: Roof, gutters: SetRoofEdgeGuttersParams['gutters']): Roof {
  requireEdgesOnRoof(roof, Object.keys(gutters))
  return checkedRoof({
    ...roof,
    outline: roof.outline.map((edge) => {
      const gutter = Object.hasOwn(gutters, edge.id) ? gutters[edge.id] : undefined
      return gutter === undefined ? edge : withGutter(edge, gutter)
    }),
  })
}

// A saved finish of the gutter lining stays when the last gutter goes, so a gutter added later
// shows it again.
const setRoofEdgeGuttersHandler: CommandHandler<Project, SetRoofEdgeGuttersParams> = {
  apply(state, params) {
    requireRoofOnFloor(state, params.floorId, params.roofId)
    requireRule(
      Object.keys(params.gutters).length > 0,
      'roof/edge-gutters-empty',
      'A set-roof-edge-gutters command needs an edge',
    )
    mapTargetFloor(state, params.floorId, (floor) =>
      withRoofChanged(floor, params.roofId, (roof) => withEdgeGutters(roof, params.gutters)),
    )
  },
}

// Parameters with no plateHeight mean "the floor's wall height", and with no profile "one plane
// for each eave", so the old key must not survive.
function withParameters(roof: Roof, parameters: RoofParameters): Roof {
  const picked = roofParametersOf(parameters)
  const next: Roof = { ...roof, ...picked }
  if (picked.plateHeight === undefined) delete next.plateHeight
  if (picked.profile === undefined) delete next.profile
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

// The parameters go first, so the roof rules check only the roof with both changes.
const setRoofFormHandler: CommandHandler<Project, SetRoofFormParams> = {
  apply(state, params) {
    requireRoofOnFloor(state, params.floorId, params.roofId)
    requireRule(
      Object.keys(params.kinds).length > 0,
      'roof/edge-kinds-empty',
      'A set-roof-form command needs an edge',
    )
    mapTargetFloor(state, params.floorId, (floor) =>
      withRoofChanged(floor, params.roofId, (roof) =>
        withEdgeKinds(withParameters(roof, params.parameters), params.kinds),
      ),
    )
  },
}

export function registerRoofCommands(registry: CommandRegistrar<Project, RoofCommands>): void {
  registry.register(ADD_ROOFS, addRoofsHandler)
  registry.register(REMOVE_ROOF, removeRoofHandler)
  registry.register(SET_ROOF_OUTLINE, setRoofOutlineHandler)
  registry.register(SET_ROOF_EDGE_KIND, setRoofEdgeKindHandler)
  registry.register(SET_ROOF_EDGE_GUTTERS, setRoofEdgeGuttersHandler)
  registry.register(SET_ROOF_PARAMETERS, setRoofParametersHandler)
  registry.register(SET_ROOF_FORM, setRoofFormHandler)
}
