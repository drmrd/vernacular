import type { Roof } from '../model/roof'
import { createRoof } from './create-roof'

export const MANSARD_PLATE_HEIGHT_MM = 3000
export const MANSARD_LOWER_PITCH = 2
export const MANSARD_BREAK_HEIGHT_MM = 2000
export const MANSARD_UPPER_PITCH = 0.5
/** The run of the lower slope up to the break: the break height over the lower pitch. */
export const MANSARD_BREAK_RUN_MM = MANSARD_BREAK_HEIGHT_MM / MANSARD_LOWER_PITCH

export interface MansardOptions {
  overhang?: number
}

/**
 * A 10 m by 8 m roof with every side an eave and a break 2 m above the plate: a steep lower slope
 * (pitch 2) under a shallow upper slope (pitch 0.5), as on a mansard.
 */
export function mansardRoof({ overhang = 0 }: MansardOptions = {}): Roof {
  return createRoof({
    id: 'mansard',
    edges: [
      { id: 'south', start: { x: 0, y: 0 } },
      { id: 'east', start: { x: 10000, y: 0 } },
      { id: 'north', start: { x: 10000, y: 8000 } },
      { id: 'west', start: { x: 0, y: 8000 } },
    ],
    pitch: MANSARD_LOWER_PITCH,
    overhang,
    rakeOverhang: 0,
    plateHeight: MANSARD_PLATE_HEIGHT_MM,
    profile: {
      breaks: [{ height: MANSARD_BREAK_HEIGHT_MM, pitchAbove: MANSARD_UPPER_PITCH }],
    },
  })
}
