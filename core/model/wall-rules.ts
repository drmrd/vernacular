import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { pathLength, wallPath } from '../geometry/wall-path'
import { assertPositiveLength } from '../units/length-bounds'
import { requireRule } from './require-rule'
import type { Wall } from './types'

export function requireWallLength(wall: Wall): void {
  requireRule(
    pathLength(wallPath(wall)) > LENGTH_TOLERANCE_MM,
    'wall/minimum-length',
    'A wall must run between two different points',
  )
}

export function requireWallThickness(thickness: number): void {
  assertPositiveLength(thickness, 'Thickness')
}
