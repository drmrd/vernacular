import { dimensionLength } from '../geometry/dimension'
import type { Dimension, Floor } from '../model/types'
import type { FloorFields } from './floor-fields'
import type { DimensionSceneNode } from './scene-graph'

export const DIMENSION_NODE_PREFIX = 'dimension:'

export function deriveDimensionNode(
  floor: FloorFields<'id'>,
  dimension: Dimension,
): DimensionSceneNode {
  return {
    id: `${DIMENSION_NODE_PREFIX}${dimension.id}`,
    kind: 'dimension',
    element: { kind: 'dimension', id: dimension.id },
    floorId: floor.id,
    start: dimension.start,
    end: dimension.end,
    offset: dimension.offset,
    length: dimensionLength(dimension),
  }
}

export function deriveDimensionNodesForFloor(floor: Floor): DimensionSceneNode[] {
  return floor.dimensions.map((dimension) => deriveDimensionNode(floor, dimension))
}
