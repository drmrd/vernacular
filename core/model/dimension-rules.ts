import { pointsCoincide } from '../geometry/tolerance'
import { requireRule } from './require-rule'
import type { Dimension } from './types'

export function requireDimensionLength(dimension: Dimension): void {
  requireRule(
    !pointsCoincide(dimension.start, dimension.end),
    'dimension/minimum-length',
    'A dimension must measure between two different points',
  )
}
