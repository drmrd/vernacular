import type { FurnitureFootprint, FurnitureInstance, Point, Project } from '../../model/types'
import type { CommandHandler, CommandOf } from '../command'
import type { CommandRegistrar } from '../command-registry'
import { assertPositiveLength } from '../../units/length-bounds'
import { mapTargetFloor } from './map-target-floor'
import { mapTargetFurniture } from './map-target-furniture'

function withoutName(furniture: FurnitureInstance): FurnitureInstance {
  const copy = { ...furniture }
  delete copy.name
  return copy
}

export const PLACE_FURNITURE = 'floor/place-furniture'

export interface PlaceFurnitureParams {
  floorId: string
  furniture: FurnitureInstance
}

export function placeFurniture(
  floorId: string,
  furniture: FurnitureInstance,
): CommandOf<FurnitureCommands, typeof PLACE_FURNITURE> {
  return {
    type: PLACE_FURNITURE,
    params: { floorId, furniture },
    description: 'Place furniture',
  }
}

const placeFurnitureHandler: CommandHandler<Project, PlaceFurnitureParams> = {
  apply(state, params) {
    mapTargetFloor(state, params.floorId, (floor) => ({
      ...floor,
      furniture: [...floor.furniture, params.furniture],
    }))
  },
}

export const MOVE_FURNITURE = 'floor/move-furniture'

export interface MoveFurnitureParams {
  floorId: string
  furnitureId: string
  position: Point
}

export function moveFurniture(
  floorId: string,
  furnitureId: string,
  position: Point,
): CommandOf<FurnitureCommands, typeof MOVE_FURNITURE> {
  return {
    type: MOVE_FURNITURE,
    params: { floorId, furnitureId, position },
    description: 'Move furniture',
  }
}

const moveFurnitureHandler: CommandHandler<Project, MoveFurnitureParams> = {
  apply(state, params) {
    mapTargetFloor(state, params.floorId, (floor) =>
      mapTargetFurniture(floor, params.furnitureId, (furniture) => ({
        ...furniture,
        position: params.position,
      })),
    )
  },
}

export const ROTATE_FURNITURE = 'floor/rotate-furniture'

export interface RotateFurnitureParams {
  floorId: string
  furnitureId: string
  rotation: number
}

export function rotateFurniture(
  floorId: string,
  furnitureId: string,
  rotation: number,
): CommandOf<FurnitureCommands, typeof ROTATE_FURNITURE> {
  return {
    type: ROTATE_FURNITURE,
    params: { floorId, furnitureId, rotation },
    description: 'Rotate furniture',
  }
}

const rotateFurnitureHandler: CommandHandler<Project, RotateFurnitureParams> = {
  apply(state, params) {
    mapTargetFloor(state, params.floorId, (floor) =>
      mapTargetFurniture(floor, params.furnitureId, (furniture) => ({
        ...furniture,
        rotation: params.rotation,
      })),
    )
  },
}

export const RESIZE_FURNITURE = 'floor/resize-furniture'

export interface ResizeFurnitureParams {
  floorId: string
  furnitureId: string
  footprint: FurnitureFootprint
}

export function resizeFurniture(
  floorId: string,
  furnitureId: string,
  footprint: FurnitureFootprint,
): CommandOf<FurnitureCommands, typeof RESIZE_FURNITURE> {
  return {
    type: RESIZE_FURNITURE,
    params: { floorId, furnitureId, footprint },
    description: 'Resize furniture',
  }
}

const resizeFurnitureHandler: CommandHandler<Project, ResizeFurnitureParams> = {
  apply(state, params) {
    assertPositiveLength(params.footprint.width, 'Width')
    assertPositiveLength(params.footprint.depth, 'Depth')
    mapTargetFloor(state, params.floorId, (floor) =>
      mapTargetFurniture(floor, params.furnitureId, (furniture) => ({
        ...furniture,
        footprint: params.footprint,
      })),
    )
  },
}

export const SET_FURNITURE_HEIGHT = 'floor/set-furniture-height'

export interface SetFurnitureHeightParams {
  floorId: string
  furnitureId: string
  height: number
}

export function setFurnitureHeight(
  floorId: string,
  furnitureId: string,
  height: number,
): CommandOf<FurnitureCommands, typeof SET_FURNITURE_HEIGHT> {
  return {
    type: SET_FURNITURE_HEIGHT,
    params: { floorId, furnitureId, height },
    description: 'Set furniture height',
  }
}

const setFurnitureHeightHandler: CommandHandler<Project, SetFurnitureHeightParams> = {
  apply(state, params) {
    assertPositiveLength(params.height, 'Height')
    mapTargetFloor(state, params.floorId, (floor) =>
      mapTargetFurniture(floor, params.furnitureId, (furniture) => ({
        ...furniture,
        height: params.height,
      })),
    )
  },
}

export const SET_FURNITURE_NAME = 'floor/set-furniture-name'

export interface SetFurnitureNameParams {
  floorId: string
  furnitureId: string
  name: string
}

export function setFurnitureName(
  floorId: string,
  furnitureId: string,
  name: string,
): CommandOf<FurnitureCommands, typeof SET_FURNITURE_NAME> {
  return {
    type: SET_FURNITURE_NAME,
    params: { floorId, furnitureId, name },
    description: 'Set furniture name',
  }
}

const setFurnitureNameHandler: CommandHandler<Project, SetFurnitureNameParams> = {
  apply(state, params) {
    mapTargetFloor(state, params.floorId, (floor) =>
      mapTargetFurniture(floor, params.furnitureId, (furniture) =>
        params.name === '' ? withoutName(furniture) : { ...furniture, name: params.name },
      ),
    )
  },
}

export const REMOVE_FURNITURE = 'floor/remove-furniture'

export interface RemoveFurnitureParams {
  floorId: string
  furnitureId: string
}

export function removeFurniture(
  floorId: string,
  furnitureId: string,
): CommandOf<FurnitureCommands, typeof REMOVE_FURNITURE> {
  return {
    type: REMOVE_FURNITURE,
    params: { floorId, furnitureId },
    description: 'Remove furniture',
  }
}

const removeFurnitureHandler: CommandHandler<Project, RemoveFurnitureParams> = {
  apply(state, params) {
    mapTargetFloor(state, params.floorId, (floor) => ({
      ...floor,
      furniture: floor.furniture.filter((furniture) => furniture.id !== params.furnitureId),
    }))
  },
}

export interface FurnitureCommands {
  [PLACE_FURNITURE]: PlaceFurnitureParams
  [MOVE_FURNITURE]: MoveFurnitureParams
  [ROTATE_FURNITURE]: RotateFurnitureParams
  [RESIZE_FURNITURE]: ResizeFurnitureParams
  [SET_FURNITURE_HEIGHT]: SetFurnitureHeightParams
  [SET_FURNITURE_NAME]: SetFurnitureNameParams
  [REMOVE_FURNITURE]: RemoveFurnitureParams
}

export function registerFurnitureCommands(
  registry: CommandRegistrar<Project, FurnitureCommands>,
): void {
  registry.register(PLACE_FURNITURE, placeFurnitureHandler)
  registry.register(MOVE_FURNITURE, moveFurnitureHandler)
  registry.register(ROTATE_FURNITURE, rotateFurnitureHandler)
  registry.register(RESIZE_FURNITURE, resizeFurnitureHandler)
  registry.register(SET_FURNITURE_HEIGHT, setFurnitureHeightHandler)
  registry.register(SET_FURNITURE_NAME, setFurnitureNameHandler)
  registry.register(REMOVE_FURNITURE, removeFurnitureHandler)
}
