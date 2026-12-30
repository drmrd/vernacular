// A wall in running bond of the modular brick, written out by hand, for the tests of the rules of a
// brick. A test names only the lengths that it changes.

import { colorFromHex } from '../../color/color'
import type { BrickSize } from '../../model/paint'
import type { PatternFinish } from '../../paint/pattern-colors'

const MODULAR_BRICK: BrickSize = { length: 193.7, width: 92.1, joint: 9.5 }
export const MODULAR_COURSE_MM = 67.7

export function runningBond(
  changed: Partial<BrickSize> = {},
  courseMm = MODULAR_COURSE_MM,
): PatternFinish {
  return {
    kind: 'pattern',
    patternId: 'brick-running-bond',
    scale: courseMm,
    colors: [colorFromHex('#9c4a35'), colorFromHex('#d8d2c4')],
    brick: { ...MODULAR_BRICK, ...changed },
  }
}
