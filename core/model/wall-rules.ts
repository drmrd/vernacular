import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { pathLength, wallPath } from '../geometry/wall-path'
import { profileSetsThickness } from '../scene/construction-profile'
import { assertPositiveLength } from '../units/length-bounds'
import { requireRule } from './require-rule'
import type { Wall } from './types'

export const WALL_THICKNESS_FROM_PROFILE_MESSAGE =
  'The construction profile of the wall sets its thickness'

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

export function requireOwnThickness(wall: Pick<Wall, 'constructionProfile'>): void {
  requireRule(
    !profileSetsThickness(wall),
    'wall/thickness-from-profile',
    WALL_THICKNESS_FROM_PROFILE_MESSAGE,
  )
}
