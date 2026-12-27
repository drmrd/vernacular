import { requireOpeningHeights } from '../../model/opening-length-rules'
import type { Opening, Project } from '../../model/types'
import { builtinElementTypes } from '../../registries/element-types'
import { openingKindOfType } from '../../registries/opening-kind'
import { getEntry } from '../../registries/registry'
import { requireClearWall } from '../../topology/require-clear-wall'
import { requireHostWall } from '../../topology/require-host-wall'
import { requireOpeningWidth } from '../../topology/require-opening-width'
import { requireWithinWall } from '../../topology/require-within-wall'
import { assertPositiveLength } from '../../units/length-bounds'
import type { CommandHandler, CommandOf } from '../command'
import type { CommandRegistrar } from '../command-registry'
import { withoutEntranceMark } from '../entrance-rule'
import { changeOpening, changeOpeningStretch, requireOpening } from './change-opening'
import { mapTargetFloor } from './map-target-floor'
import {
  SET_OPENING_PROJECTION,
  setOpeningProjectionHandler,
  type SetOpeningProjectionParams,
} from './opening-projection-command'
import {
  SET_OPENING_SILL_OR_LINTEL,
  setOpeningSillOrLintelHandler,
  type SetOpeningSillOrLintelParams,
} from './opening-sill-or-lintel-command'
import { requireFloor } from './require-floor'

export {
  SET_OPENING_PROJECTION,
  setOpeningProjection,
  type SetOpeningProjectionParams,
} from './opening-projection-command'
export {
  SET_OPENING_SILL_OR_LINTEL,
  setOpeningSillOrLintel,
  type OpeningSillOrLintelChange,
  type SetOpeningSillOrLintelParams,
} from './opening-sill-or-lintel-command'

export type OpeningOrientationAxis = 'hinge' | 'facing'

export interface OpeningDimensions {
  width: number
  height: number
  sillHeight: number
}

export const PLACE_OPENING = 'floor/place-opening'

export interface PlaceOpeningParams {
  floorId: string
  opening: Opening
}

export function placeOpening(
  floorId: string,
  opening: Opening,
): CommandOf<OpeningCommands, typeof PLACE_OPENING> {
  return {
    type: PLACE_OPENING,
    params: { floorId, opening },
    description: 'Place opening',
  }
}

const placeOpeningHandler: CommandHandler<Project, PlaceOpeningParams> = {
  apply(state, params) {
    const target = requireFloor(state, params.floorId)
    requireHostWall(target, params.opening)
    requireOpeningWidth(params.opening, { walls: target.walls, units: state.meta.units })
    requireWithinWall(params.opening, target.walls)
    requireClearWall(params.opening, target)
    mapTargetFloor(state, params.floorId, (floor) => ({
      ...floor,
      openings: [...floor.openings, withoutEntranceMark(params.opening)],
    }))
  },
}

export const MOVE_OPENING = 'floor/move-opening'

export interface MoveOpeningParams {
  floorId: string
  openingId: string
  position: number
}

export function moveOpening(
  floorId: string,
  openingId: string,
  position: number,
): CommandOf<OpeningCommands, typeof MOVE_OPENING> {
  return {
    type: MOVE_OPENING,
    params: { floorId, openingId, position },
    description: 'Move opening',
  }
}

const moveOpeningHandler: CommandHandler<Project, MoveOpeningParams> = {
  apply(state, params) {
    changeOpeningStretch(state, params, (opening) => ({ ...opening, position: params.position }))
  },
}

export const RESIZE_OPENING = 'floor/resize-opening'

export interface ResizeOpeningParams {
  floorId: string
  openingId: string
  dimensions: OpeningDimensions
}

export function resizeOpening(
  floorId: string,
  openingId: string,
  dimensions: OpeningDimensions,
): CommandOf<OpeningCommands, typeof RESIZE_OPENING> {
  return {
    type: RESIZE_OPENING,
    params: { floorId, openingId, dimensions },
    description: 'Resize opening',
  }
}

const resizeOpeningHandler: CommandHandler<Project, ResizeOpeningParams> = {
  apply(state, params) {
    assertPositiveLength(params.dimensions.width, 'Width')
    requireOpeningHeights(params.dimensions)
    changeOpeningStretch(state, params, (opening) => ({
      ...opening,
      width: params.dimensions.width,
      height: params.dimensions.height,
      sillHeight: params.dimensions.sillHeight,
    }))
  },
}

export const RESIZE_OPENING_EDGE = 'floor/resize-opening-edge'

export interface ResizeOpeningEdgeParams {
  floorId: string
  openingId: string
  width: number
  position: number
}

// eslint-disable-next-line max-params -- floor, opening, the new width, and the new position is the natural signature for dragging one opening edge
export function resizeOpeningEdge(
  floorId: string,
  openingId: string,
  width: number,
  position: number,
): CommandOf<OpeningCommands, typeof RESIZE_OPENING_EDGE> {
  return {
    type: RESIZE_OPENING_EDGE,
    params: { floorId, openingId, width, position },
    description: 'Resize opening',
  }
}

const resizeOpeningEdgeHandler: CommandHandler<Project, ResizeOpeningEdgeParams> = {
  apply(state, params) {
    assertPositiveLength(params.width, 'Width')
    changeOpeningStretch(state, params, (opening) => ({
      ...opening,
      width: params.width,
      position: params.position,
    }))
  },
}

export const FLIP_OPENING = 'floor/flip-opening'

export interface FlipOpeningParams {
  floorId: string
  openingId: string
  axis: OpeningOrientationAxis
}

export function flipOpening(
  floorId: string,
  openingId: string,
  axis: OpeningOrientationAxis,
): CommandOf<OpeningCommands, typeof FLIP_OPENING> {
  return {
    type: FLIP_OPENING,
    params: { floorId, openingId, axis },
    description: 'Flip opening',
  }
}

function flipOpeningOrientation(opening: Opening, axis: OpeningOrientationAxis): Opening {
  if (axis === 'hinge') {
    return {
      ...opening,
      orientation: {
        ...opening.orientation,
        hinge: opening.orientation.hinge === 'start' ? 'end' : 'start',
      },
    }
  }
  return {
    ...opening,
    orientation: {
      ...opening.orientation,
      facing: opening.orientation.facing === 'positive' ? 'negative' : 'positive',
    },
  }
}

const flipOpeningHandler: CommandHandler<Project, FlipOpeningParams> = {
  apply(state, params) {
    changeOpening(state, params, (opening) => flipOpeningOrientation(opening, params.axis))
  },
}

export const SET_OPENING_TYPE = 'floor/set-opening-type'

export interface SetOpeningTypeParams {
  floorId: string
  openingId: string
  /** An ElementType id; the authority for valid ids is `builtinElementTypes`. */
  type: string
}

export function setOpeningType(
  floorId: string,
  openingId: string,
  type: string,
): CommandOf<OpeningCommands, typeof SET_OPENING_TYPE> {
  return {
    type: SET_OPENING_TYPE,
    params: { floorId, openingId, type },
    description: 'Change opening type',
  }
}

// Converting between a door and a window resets the type-defining dimensions
// (sill height and height) to the new type's defaults while preserving placement. The stored
// sill goes too: a window sill and a door threshold are different stones.
function retypeOpening(opening: Opening, type: string): Opening {
  const oldKind = openingKindOfType(opening.type)
  const newKind = openingKindOfType(type)
  const newEntry = getEntry(builtinElementTypes, type)
  const isCrossCategory = oldKind !== undefined && newKind !== undefined && oldKind !== newKind
  const carried = oldKind === 'door' && newKind === 'door' ? opening : withoutEntranceMark(opening)
  if (!isCrossCategory || !newEntry?.opening) {
    return { ...carried, type }
  }
  const converted = {
    ...carried,
    type,
    sillHeight: newEntry.opening.defaultSillHeight,
    height: newEntry.opening.defaultHeight,
  }
  delete converted.sill
  return converted
}

const setOpeningTypeHandler: CommandHandler<Project, SetOpeningTypeParams> = {
  apply(state, params) {
    changeOpening(state, params, (opening) => retypeOpening(opening, params.type))
  },
}

export const REMOVE_OPENING = 'floor/remove-opening'

export interface RemoveOpeningParams {
  floorId: string
  openingId: string
}

export function removeOpening(
  floorId: string,
  openingId: string,
): CommandOf<OpeningCommands, typeof REMOVE_OPENING> {
  return {
    type: REMOVE_OPENING,
    params: { floorId, openingId },
    description: 'Remove opening',
  }
}

const removeOpeningHandler: CommandHandler<Project, RemoveOpeningParams> = {
  apply(state, params) {
    requireOpening(state, params)
    mapTargetFloor(state, params.floorId, (floor) => ({
      ...floor,
      openings: floor.openings.filter((opening) => opening.id !== params.openingId),
    }))
  },
}

export interface OpeningCommands {
  [PLACE_OPENING]: PlaceOpeningParams
  [MOVE_OPENING]: MoveOpeningParams
  [RESIZE_OPENING]: ResizeOpeningParams
  [RESIZE_OPENING_EDGE]: ResizeOpeningEdgeParams
  [FLIP_OPENING]: FlipOpeningParams
  [SET_OPENING_TYPE]: SetOpeningTypeParams
  [SET_OPENING_PROJECTION]: SetOpeningProjectionParams
  [SET_OPENING_SILL_OR_LINTEL]: SetOpeningSillOrLintelParams
  [REMOVE_OPENING]: RemoveOpeningParams
}

export function registerOpeningCommands(
  registry: CommandRegistrar<Project, OpeningCommands>,
): void {
  registry.register(PLACE_OPENING, placeOpeningHandler)
  registry.register(MOVE_OPENING, moveOpeningHandler)
  registry.register(RESIZE_OPENING, resizeOpeningHandler)
  registry.register(RESIZE_OPENING_EDGE, resizeOpeningEdgeHandler)
  registry.register(FLIP_OPENING, flipOpeningHandler)
  registry.register(SET_OPENING_TYPE, setOpeningTypeHandler)
  registry.register(SET_OPENING_PROJECTION, setOpeningProjectionHandler)
  registry.register(SET_OPENING_SILL_OR_LINTEL, setOpeningSillOrLintelHandler)
  registry.register(REMOVE_OPENING, removeOpeningHandler)
}
