import { pointsCoincide } from '../../geometry/tolerance'
import { requireRule } from '../../model/require-rule'
import type { Dimension, Project } from '../../model/types'
import type { CommandHandler, CommandOf } from '../command'
import type { CommandRegistrar } from '../command-registry'
import { mapTargetFloor } from './map-target-floor'

export const ADD_DIMENSION = 'floor/add-dimension'

export interface AddDimensionParams {
  floorId: string
  dimension: Dimension
}

export function addDimension(
  floorId: string,
  dimension: Dimension,
): CommandOf<DimensionCommands, typeof ADD_DIMENSION> {
  return {
    type: ADD_DIMENSION,
    params: { floorId, dimension },
    description: 'Add dimension',
  }
}

const addDimensionHandler: CommandHandler<Project, AddDimensionParams> = {
  apply(state, params) {
    requireRule(
      !pointsCoincide(params.dimension.start, params.dimension.end),
      'dimension/minimum-length',
      'A dimension must measure between two different points',
    )
    mapTargetFloor(state, params.floorId, (floor) => ({
      ...floor,
      dimensions: [...floor.dimensions, params.dimension],
    }))
  },
}

export const REMOVE_DIMENSION = 'floor/remove-dimension'

export interface RemoveDimensionParams {
  floorId: string
  dimensionId: string
}

export function removeDimension(
  floorId: string,
  dimensionId: string,
): CommandOf<DimensionCommands, typeof REMOVE_DIMENSION> {
  return {
    type: REMOVE_DIMENSION,
    params: { floorId, dimensionId },
    description: 'Remove dimension',
  }
}

const removeDimensionHandler: CommandHandler<Project, RemoveDimensionParams> = {
  apply(state, params) {
    mapTargetFloor(state, params.floorId, (floor) => ({
      ...floor,
      dimensions: floor.dimensions.filter((dimension) => dimension.id !== params.dimensionId),
    }))
  },
}

export interface DimensionCommands {
  [ADD_DIMENSION]: AddDimensionParams
  [REMOVE_DIMENSION]: RemoveDimensionParams
}

export function registerDimensionCommands(
  registry: CommandRegistrar<Project, DimensionCommands>,
): void {
  registry.register(ADD_DIMENSION, addDimensionHandler)
  registry.register(REMOVE_DIMENSION, removeDimensionHandler)
}
