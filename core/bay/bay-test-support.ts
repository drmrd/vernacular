import type { Bay } from '../model/bay'

export const SAMPLE_WINDOW = { type: 'double-hung-window', height: 1500, sillHeight: 600 }
export const SAMPLE_GLAZING = { ...SAMPLE_WINDOW, jamb: 150 }

/**
 * The sample bay of the design: canted, 2400 wide, 600 deep, at 45 degrees, in the middle of a
 * wall 8000 long, on its positive side, with the default window on each of its three facets.
 * Built by hand so a test of one bay function does not depend on the function that creates bays.
 */
export function sampleBay(overrides: Partial<Bay> = {}): Bay {
  return {
    id: 'bay-1',
    type: 'canted-bay',
    hostWallId: 'south',
    position: 4000,
    side: 'positive',
    width: 2400,
    depth: 600,
    sideAngle: 45,
    glazing: { ...SAMPLE_GLAZING },
    facets: [
      { window: { ...SAMPLE_WINDOW } },
      { window: { ...SAMPLE_WINDOW } },
      { window: { ...SAMPLE_WINDOW } },
    ],
    ...overrides,
  }
}

/** A box bay 1800 wide and 450 deep on the same wall, with no side angle and the same windows. */
export function sampleBoxBay(overrides: Partial<Bay> = {}): Bay {
  return {
    id: 'bay-1',
    type: 'box-bay',
    hostWallId: 'south',
    position: 4000,
    side: 'positive',
    width: 1800,
    depth: 450,
    glazing: { ...SAMPLE_GLAZING },
    facets: [
      { window: { ...SAMPLE_WINDOW } },
      { window: { ...SAMPLE_WINDOW } },
      { window: { ...SAMPLE_WINDOW } },
    ],
    ...overrides,
  }
}
