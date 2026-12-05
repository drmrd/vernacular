import type { FurnitureInstance, Project } from '../../model/types'
import type { Command, CommandHandler } from '../command'
import type { CommandRegistry } from '../command-registry'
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
): Command<SetFurnitureElevationParams> {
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

export function registerFurnitureElevationAndFitCommands(
  registry: CommandRegistry<Project>,
): CommandRegistry<Project> {
  return registry.register(SET_FURNITURE_ELEVATION, setFurnitureElevationHandler)
}
