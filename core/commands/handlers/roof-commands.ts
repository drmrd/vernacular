import type { Roof, RoofEdge, RoofEdgeKind, RoofGutter } from '../../model/roof'
import type { CommandOf, LegacyCoalescing } from '../command'
import { coalesceMatchingParams } from './coalesce-matching-params'

export const ADD_ROOFS = 'floor/add-roofs'

export interface AddRoofsParams {
  floorId: string
  roofs: Roof[]
}

export function addRoofs(
  floorId: string,
  roofs: Roof[],
): CommandOf<RoofCommands, typeof ADD_ROOFS> {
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

export function removeRoof(
  floorId: string,
  roofId: string,
): CommandOf<RoofCommands, typeof REMOVE_ROOF> {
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
): CommandOf<RoofCommands, typeof SET_ROOF_OUTLINE> & LegacyCoalescing {
  return {
    type: SET_ROOF_OUTLINE,
    params: { floorId, roofId, outline },
    description: 'Set roof outline',
    coalesceWith: coalesceMatchingParams({ floorId, roofId }, () =>
      setRoofOutline(floorId, roofId, outline),
    ),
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
): CommandOf<RoofCommands, typeof SET_ROOF_EDGE_KIND> {
  return {
    type: SET_ROOF_EDGE_KIND,
    params: { floorId, roofId, kinds },
    description: 'Set roof edge kind',
  }
}

export const SET_ROOF_EDGE_GUTTERS = 'floor/set-roof-edge-gutters'

export interface SetRoofEdgeGuttersParams {
  floorId: string
  roofId: string
  /** The new gutter of each named edge, by edge id; null removes the gutter. */
  gutters: Record<string, RoofGutter | null>
}

export function setRoofEdgeGutters(
  floorId: string,
  roofId: string,
  gutters: Record<string, RoofGutter | null>,
): CommandOf<RoofCommands, typeof SET_ROOF_EDGE_GUTTERS> {
  return {
    type: SET_ROOF_EDGE_GUTTERS,
    params: { floorId, roofId, gutters },
    description: 'Set roof gutters',
  }
}

export const SET_ROOF_PARAMETERS = 'floor/set-roof-parameters'

export type RoofParameters = Pick<
  Roof,
  'pitch' | 'overhang' | 'rakeOverhang' | 'plateHeight' | 'profile'
>

/**
 * The roof parameters of a source with no plate height, so the roof follows the wall height. The
 * profile stays, as a copy, and its key is present only when the source has one.
 */
export function roofParametersWithoutPlateHeight({
  pitch,
  overhang,
  rakeOverhang,
  profile,
}: RoofParameters): RoofParameters {
  const parameters: RoofParameters = { pitch, overhang, rakeOverhang }
  if (profile !== undefined) {
    parameters.profile = { breaks: profile.breaks.map((roofBreak) => ({ ...roofBreak })) }
  }
  return parameters
}

/** The roof parameters of a source. The plateHeight key is present only when the source has one. */
export function roofParametersOf(source: RoofParameters): RoofParameters {
  const parameters = roofParametersWithoutPlateHeight(source)
  if (source.plateHeight !== undefined) parameters.plateHeight = source.plateHeight
  return parameters
}

export interface SetRoofParametersParams {
  floorId: string
  roofId: string
  parameters: RoofParameters
}

export function setRoofParameters(
  floorId: string,
  roofId: string,
  parameters: RoofParameters,
): CommandOf<RoofCommands, typeof SET_ROOF_PARAMETERS> & LegacyCoalescing {
  return {
    type: SET_ROOF_PARAMETERS,
    params: { floorId, roofId, parameters },
    description: 'Set roof parameters',
    coalesceWith: coalesceMatchingParams({ floorId, roofId }, () =>
      setRoofParameters(floorId, roofId, parameters),
    ),
  }
}

export const SET_ROOF_FORM = 'floor/set-roof-form'

export interface SetRoofFormParams {
  floorId: string
  roofId: string
  /** The new kind of each named edge, by edge id. */
  kinds: Record<string, RoofEdgeKind>
  parameters: RoofParameters
}

/** Sets the edge kinds and the parameters in one undo step, as a change of form needs both. */
export function setRoofForm(
  floorId: string,
  roofId: string,
  { kinds, parameters }: Pick<SetRoofFormParams, 'kinds' | 'parameters'>,
): CommandOf<RoofCommands, typeof SET_ROOF_FORM> {
  return {
    type: SET_ROOF_FORM,
    params: { floorId, roofId, kinds, parameters },
    description: 'Set roof form',
  }
}

export interface RoofCommands {
  [ADD_ROOFS]: AddRoofsParams
  [REMOVE_ROOF]: RemoveRoofParams
  [SET_ROOF_OUTLINE]: SetRoofOutlineParams
  [SET_ROOF_EDGE_KIND]: SetRoofEdgeKindParams
  [SET_ROOF_EDGE_GUTTERS]: SetRoofEdgeGuttersParams
  [SET_ROOF_PARAMETERS]: SetRoofParametersParams
  [SET_ROOF_FORM]: SetRoofFormParams
}
