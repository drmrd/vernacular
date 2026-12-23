import { isUnderlayScale } from '../../geometry/calibration'
import { translatePoint } from '../../geometry/point'
import { requireRule } from '../../model/require-rule'
import type { Floor, Point, Project, Underlay, UnderlayPlacement } from '../../model/types'
import { checkUnderlayOpacity } from '../../model/underlay-rules'
import type { CommandHandler, CommandOf } from '../command'
import type { CommandRegistrar } from '../command-registry'
import { mapTargetFloor } from './map-target-floor'

// Returns a new floor whose underlay matching `underlayId` is replaced by `update(underlay)`;
// all other underlays are reference-equal.
function mapTargetUnderlay(
  floor: Floor,
  underlayId: string,
  update: (underlay: Underlay) => Underlay,
): Floor {
  return {
    ...floor,
    underlays: floor.underlays.map((underlay) =>
      underlay.id === underlayId ? update(underlay) : underlay,
    ),
  }
}

export const PLACE_UNDERLAY = 'floor/place-underlay'

export interface PlaceUnderlayParams {
  floorId: string
  underlay: Underlay
}

export function placeUnderlay(
  floorId: string,
  underlay: Underlay,
): CommandOf<UnderlayCommands, typeof PLACE_UNDERLAY> {
  return {
    type: PLACE_UNDERLAY,
    params: { floorId, underlay },
    description: 'Place underlay',
  }
}

const placeUnderlayHandler: CommandHandler<Project, PlaceUnderlayParams> = {
  apply(state, params) {
    mapTargetFloor(state, params.floorId, (floor) => ({
      ...floor,
      underlays: [...floor.underlays, params.underlay],
    }))
  },
}

export const CALIBRATE_UNDERLAY = 'floor/calibrate-underlay'

export interface CalibrateUnderlayParams {
  floorId: string
  underlayId: string
  placement: UnderlayPlacement
}

export function calibrateUnderlay(
  floorId: string,
  underlayId: string,
  placement: UnderlayPlacement,
): CommandOf<UnderlayCommands, typeof CALIBRATE_UNDERLAY> {
  return {
    type: CALIBRATE_UNDERLAY,
    params: { floorId, underlayId, placement },
    description: 'Calibrate underlay',
  }
}

const calibrateUnderlayHandler: CommandHandler<Project, CalibrateUnderlayParams> = {
  apply(state, params) {
    requireRule(
      isUnderlayScale(params.placement.millimetersPerPixel),
      'underlay/calibration',
      'The scale of an underlay must be a number above 0',
    )
    mapTargetFloor(state, params.floorId, (floor) =>
      mapTargetUnderlay(floor, params.underlayId, (underlay) => ({
        ...underlay,
        placement: params.placement,
      })),
    )
  },
}

export const MOVE_UNDERLAY = 'floor/move-underlay'

export interface MoveUnderlayParams {
  floorId: string
  underlayId: string
  delta: Point
}

export function moveUnderlay(
  floorId: string,
  underlayId: string,
  delta: Point,
): CommandOf<UnderlayCommands, typeof MOVE_UNDERLAY> {
  return {
    type: MOVE_UNDERLAY,
    params: { floorId, underlayId, delta },
    description: 'Move underlay',
  }
}

const moveUnderlayHandler: CommandHandler<Project, MoveUnderlayParams> = {
  apply(state, params) {
    mapTargetFloor(state, params.floorId, (floor) =>
      mapTargetUnderlay(floor, params.underlayId, (underlay) => ({
        ...underlay,
        placement: {
          ...underlay.placement,
          offset: translatePoint(underlay.placement.offset, params.delta),
        },
      })),
    )
  },
}

export const SET_UNDERLAY_OPACITY = 'floor/set-underlay-opacity'

export interface SetUnderlayOpacityParams {
  floorId: string
  underlayId: string
  opacity: number
}

export function setUnderlayOpacity(
  floorId: string,
  underlayId: string,
  opacity: number,
): CommandOf<UnderlayCommands, typeof SET_UNDERLAY_OPACITY> {
  return {
    type: SET_UNDERLAY_OPACITY,
    params: { floorId, underlayId, opacity },
    description: 'Set underlay opacity',
  }
}

const setUnderlayOpacityHandler: CommandHandler<Project, SetUnderlayOpacityParams> = {
  apply(state, params) {
    checkUnderlayOpacity(params.opacity)
    mapTargetFloor(state, params.floorId, (floor) =>
      mapTargetUnderlay(floor, params.underlayId, (underlay) => ({
        ...underlay,
        opacity: params.opacity,
      })),
    )
  },
}

export const SET_UNDERLAY_VISIBILITY = 'floor/set-underlay-visibility'

export interface SetUnderlayVisibilityParams {
  floorId: string
  underlayId: string
  visible: boolean
}

export function setUnderlayVisibility(
  floorId: string,
  underlayId: string,
  visible: boolean,
): CommandOf<UnderlayCommands, typeof SET_UNDERLAY_VISIBILITY> {
  return {
    type: SET_UNDERLAY_VISIBILITY,
    params: { floorId, underlayId, visible },
    description: 'Set underlay visibility',
  }
}

const setUnderlayVisibilityHandler: CommandHandler<Project, SetUnderlayVisibilityParams> = {
  apply(state, params) {
    mapTargetFloor(state, params.floorId, (floor) =>
      mapTargetUnderlay(floor, params.underlayId, (underlay) => ({
        ...underlay,
        visible: params.visible,
      })),
    )
  },
}

export const REMOVE_UNDERLAY = 'floor/remove-underlay'

export interface RemoveUnderlayParams {
  floorId: string
  underlayId: string
}

export function removeUnderlay(
  floorId: string,
  underlayId: string,
): CommandOf<UnderlayCommands, typeof REMOVE_UNDERLAY> {
  return {
    type: REMOVE_UNDERLAY,
    params: { floorId, underlayId },
    description: 'Remove underlay',
  }
}

const removeUnderlayHandler: CommandHandler<Project, RemoveUnderlayParams> = {
  apply(state, params) {
    mapTargetFloor(state, params.floorId, (floor) => ({
      ...floor,
      underlays: floor.underlays.filter((underlay) => underlay.id !== params.underlayId),
    }))
  },
}

export interface UnderlayCommands {
  [PLACE_UNDERLAY]: PlaceUnderlayParams
  [CALIBRATE_UNDERLAY]: CalibrateUnderlayParams
  [MOVE_UNDERLAY]: MoveUnderlayParams
  [SET_UNDERLAY_OPACITY]: SetUnderlayOpacityParams
  [SET_UNDERLAY_VISIBILITY]: SetUnderlayVisibilityParams
  [REMOVE_UNDERLAY]: RemoveUnderlayParams
}

export function registerUnderlayCommands(
  registry: CommandRegistrar<Project, UnderlayCommands>,
): void {
  registry.register(PLACE_UNDERLAY, placeUnderlayHandler)
  registry.register(CALIBRATE_UNDERLAY, calibrateUnderlayHandler)
  registry.register(MOVE_UNDERLAY, moveUnderlayHandler)
  registry.register(SET_UNDERLAY_OPACITY, setUnderlayOpacityHandler)
  registry.register(SET_UNDERLAY_VISIBILITY, setUnderlayVisibilityHandler)
  registry.register(REMOVE_UNDERLAY, removeUnderlayHandler)
}
