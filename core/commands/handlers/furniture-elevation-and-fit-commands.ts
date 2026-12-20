import type { FurnitureFit, FurnitureInstance, Project } from '../../model/types'
import type { CommandHandler, CommandOf } from '../command'
import type { CommandRegistrar } from '../command-registry'
import { DEFAULT_FURNITURE_FIT, isFurnitureFit } from '../../model/furniture-fit'
import { assertNonNegativeLength } from '../../units/length-bounds'
import { mapTargetFloor } from './map-target-floor'
import { mapTargetFurniture } from './map-target-furniture'

export const SET_FURNITURE_ELEVATION = 'floor/set-furniture-elevation'

export interface SetFurnitureElevationParams {
  floorId: string
  furnitureId: string
  elevationZ: number
}

export function setFurnitureElevation(
  floorId: string,
  furnitureId: string,
  elevationZ: number,
): CommandOf<FurnitureElevationAndFitCommands, typeof SET_FURNITURE_ELEVATION> {
  return {
    type: SET_FURNITURE_ELEVATION,
    params: { floorId, furnitureId, elevationZ },
    description: 'Set furniture elevation',
  }
}

const setFurnitureElevationHandler: CommandHandler<Project, SetFurnitureElevationParams> = {
  apply(state, params) {
    assertNonNegativeLength(params.elevationZ, 'Elevation')
    mapTargetFloor(state, params.floorId, (floor) =>
      mapTargetFurniture(
        floor,
        params.furnitureId,
        (furniture): FurnitureInstance => ({ ...furniture, elevationZ: params.elevationZ }),
      ),
    )
  },
}

export const SET_FURNITURE_FIT = 'floor/set-furniture-fit'

export interface SetFurnitureFitParams {
  floorId: string
  furnitureId: string
  fit: FurnitureFit
}

export function setFurnitureFit(
  floorId: string,
  furnitureId: string,
  fit: FurnitureFit,
): CommandOf<FurnitureElevationAndFitCommands, typeof SET_FURNITURE_FIT> {
  return {
    type: SET_FURNITURE_FIT,
    params: { floorId, furnitureId, fit },
    description: 'Set furniture fit',
  }
}

function withFit(furniture: FurnitureInstance, fit: FurnitureFit): FurnitureInstance {
  if (fit !== DEFAULT_FURNITURE_FIT) return { ...furniture, fit }
  const copy = { ...furniture }
  delete copy.fit
  return copy
}

const setFurnitureFitHandler: CommandHandler<Project, SetFurnitureFitParams> = {
  apply(state, params) {
    if (!isFurnitureFit(params.fit)) {
      throw new Error(`Unknown furniture fit: ${String(params.fit)}`)
    }
    mapTargetFloor(state, params.floorId, (floor) =>
      mapTargetFurniture(floor, params.furnitureId, (furniture) => withFit(furniture, params.fit)),
    )
  },
}

export interface FurnitureElevationAndFitCommands {
  [SET_FURNITURE_ELEVATION]: SetFurnitureElevationParams
  [SET_FURNITURE_FIT]: SetFurnitureFitParams
}

export function registerFurnitureElevationAndFitCommands(
  registry: CommandRegistrar<Project, FurnitureElevationAndFitCommands>,
): void {
  registry.register(SET_FURNITURE_ELEVATION, setFurnitureElevationHandler)
  registry.register(SET_FURNITURE_FIT, setFurnitureFitHandler)
}
