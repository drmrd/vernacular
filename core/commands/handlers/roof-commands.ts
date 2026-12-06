import type { Roof, RoofEdge, RoofEdgeKind } from '../../model/roof'
import type { Command } from '../command'

// Merges a roof edit with the immediately preceding command of the same type on the same roof, so
// one continuous gesture is one undo step. `rebuild` runs only while coalescing, never at
// construction time, which would recurse.
function coalesceSameRoof(floorId: string, roofId: string, rebuild: () => Command) {
  return (previous: Command) => {
    const next = rebuild()
    const before = previous.params as { floorId: string; roofId: string }
    const sameRoof = before.floorId === floorId && before.roofId === roofId
    return previous.type === next.type && sameRoof ? next : null
  }
}

export const ADD_ROOFS = 'floor/add-roofs'

export interface AddRoofsParams {
  floorId: string
  roofs: Roof[]
}

export function addRoofs(floorId: string, roofs: Roof[]): Command<AddRoofsParams> {
  return {
    type: ADD_ROOFS,
    params: { floorId, roofs },
    description: roofs.length === 1 ? 'Add roof' : 'Add roofs',
  }
}

export const REMOVE_ROOF = 'floor/remove-roof'

export interface RemoveRoofParams {
  floorId: string
  roofId: string
}

export function removeRoof(floorId: string, roofId: string): Command<RemoveRoofParams> {
  return {
    type: REMOVE_ROOF,
    params: { floorId, roofId },
    description: 'Remove roof',
  }
}

export const SET_ROOF_OUTLINE = 'floor/set-roof-outline'

export interface SetRoofOutlineParams {
  floorId: string
  roofId: string
  outline: RoofEdge[]
}

export function setRoofOutline(
  floorId: string,
  roofId: string,
  outline: RoofEdge[],
): Command<SetRoofOutlineParams> {
  return {
    type: SET_ROOF_OUTLINE,
    params: { floorId, roofId, outline },
    description: 'Set roof outline',
    coalesceWith: coalesceSameRoof(floorId, roofId, () => setRoofOutline(floorId, roofId, outline)),
  }
}

export const SET_ROOF_EDGE_KIND = 'floor/set-roof-edge-kind'

export interface SetRoofEdgeKindParams {
  floorId: string
  roofId: string
  /** The new kind of each named edge, by edge id. */
  kinds: Record<string, RoofEdgeKind>
}

export function setRoofEdgeKinds(
  floorId: string,
  roofId: string,
  kinds: Record<string, RoofEdgeKind>,
): Command<SetRoofEdgeKindParams> {
  return {
    type: SET_ROOF_EDGE_KIND,
    params: { floorId, roofId, kinds },
    description: 'Set roof edge kind',
  }
}

export const SET_ROOF_PARAMETERS = 'floor/set-roof-parameters'

export type RoofParameters = Pick<Roof, 'pitch' | 'overhang' | 'rakeOverhang' | 'plateHeight'>

export interface SetRoofParametersParams {
  floorId: string
  roofId: string
  parameters: RoofParameters
}

export function setRoofParameters(
  floorId: string,
  roofId: string,
  parameters: RoofParameters,
): Command<SetRoofParametersParams> {
  return {
    type: SET_ROOF_PARAMETERS,
    params: { floorId, roofId, parameters },
    description: 'Set roof parameters',
    coalesceWith: coalesceSameRoof(floorId, roofId, () =>
      setRoofParameters(floorId, roofId, parameters),
    ),
  }
}
