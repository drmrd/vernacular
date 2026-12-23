import { assertNonNegativeLength, assertPositiveLength } from '../units/length-bounds'
import type { FurnitureFootprint } from './types'

export function requireFurnitureFootprint({ width, depth }: FurnitureFootprint): void {
  assertPositiveLength(width, 'Width')
  assertPositiveLength(depth, 'Depth')
}

export function requireFurnitureHeight(height: number): void {
  assertPositiveLength(height, 'Height')
}

export function requireFurnitureElevation(elevationZ: number): void {
  assertNonNegativeLength(elevationZ, 'Elevation')
}
