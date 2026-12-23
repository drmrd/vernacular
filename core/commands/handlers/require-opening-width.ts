import { LENGTH_TOLERANCE_MM } from '../../geometry/tolerance'
import { requireRule } from '../../model/require-rule'
import { MIN_OPENING_WIDTH_MM, narrowestOpeningWidth } from '../../topology/openings'

/** Requires that the opening is wide enough. `widthBefore` is the width of one that stands already. */
export function requireOpeningWidth(width: number, widthBefore?: number): void {
  requireRule(
    width >= narrowestOpeningWidth(widthBefore) - LENGTH_TOLERANCE_MM,
    'opening/minimum-width',
    `An opening must be at least ${MIN_OPENING_WIDTH_MM} mm wide`,
  )
}
