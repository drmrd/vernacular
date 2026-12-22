import { vi } from 'vitest'

import type { PlacementGhost, SceneAim } from '../../core'
import type { ScenePlacement } from './scene-placement-store'

/** A ray straight down from above the origin that hits nothing. */
export const STRAIGHT_DOWN_AIM: SceneAim = {
  origin: { x: 0, y: 5000, z: 0 },
  direction: { x: 0, y: -1, z: 0 },
  pixelSpread: 0.001,
}

/** One prism standing on the ground, in an opaque color, as the editor hands it over. */
export const SNAPPED_GHOST: PlacementGhost = {
  prisms: [
    {
      footprint: [
        { x: 0, y: 0 },
        { x: 1200, y: 0 },
        { x: 1200, y: 280 },
        { x: 0, y: 280 },
      ],
      bottom: 0,
      top: 170,
    },
  ],
  color: 'rgb(200, 150, 60)',
  snapped: true,
}

/** The same ghost, floating. */
export const FLOATING_GHOST: PlacementGhost = { ...SNAPPED_GHOST, snapped: false }

/** A placement with spy handlers, so a test can see what the 3D pane called. */
export function aPlacement(overrides: Partial<ScenePlacement> = {}): ScenePlacement {
  return {
    ghost: SNAPPED_GHOST,
    onAim: vi.fn(),
    onLeave: vi.fn(),
    onPlace: vi.fn(),
    ...overrides,
  }
}
