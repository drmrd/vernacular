import { describe, expect, it } from 'vitest'

import {
  CLICK_THROUGH_AMOUNT,
  TODAY_FADED_OPACITY,
  boundsDiagonalMm,
  clickPassesThrough,
  describeDistanceFadeRule,
  distanceToBoundsMm,
  fadeAmount,
  measuredDistanceMm,
  opacityAtAmount,
  type DistanceFadeRule,
  type DistanceFadeView,
} from './fade-by-distance'
import type { Bounds3 } from './vector3'

const THRESHOLD_8_M: DistanceFadeRule = {
  measure: 'run',
  scale: 'absolute',
  shape: { kind: 'threshold', at: 8 },
  combination: 'distance',
}

const RANGE_6_TO_12_M: DistanceFadeRule = {
  ...THRESHOLD_8_M,
  shape: { kind: 'range', near: 6, far: 12 },
}

const DIAGONAL_MM = 10_000

function view(distanceMm: number, facesCamera = true): DistanceFadeView {
  return { distanceMm, diagonalMm: DIAGONAL_MM, facesCamera }
}

const RUN_BOX: Bounds3 = { min: { x: 0, y: 0, z: -100 }, max: { x: 4000, y: 2400, z: 100 } }
const BUILDING_BOX: Bounds3 = {
  min: { x: 0, y: 0, z: -7000 },
  max: { x: 10_000, y: 2400, z: 3000 },
}

describe('fadeAmount, the combinations', () => {
  it('direction only fades a run that faces the camera at any distance, as today', () => {
    const rule: DistanceFadeRule = { ...THRESHOLD_8_M, combination: 'direction' }
    expect(fadeAmount(rule, view(1_000_000, true))).toBe(1)
    expect(fadeAmount(rule, view(0, false))).toBe(0)
  })

  it('distance only ignores the direction', () => {
    expect(fadeAmount(THRESHOLD_8_M, view(5000, false))).toBe(1)
    expect(fadeAmount(THRESHOLD_8_M, view(9000, true))).toBe(0)
  })

  it('direction and distance fades only a run that faces the camera and is close enough', () => {
    const rule: DistanceFadeRule = { ...THRESHOLD_8_M, combination: 'direction-and-distance' }
    expect(fadeAmount(rule, view(5000, true))).toBe(1)
    expect(fadeAmount(rule, view(5000, false))).toBe(0)
    expect(fadeAmount(rule, view(9000, true))).toBe(0)
  })
})

describe('fadeAmount, the shapes', () => {
  it('a threshold fades at its distance and closer, and not beyond', () => {
    expect(fadeAmount(THRESHOLD_8_M, view(0))).toBe(1)
    expect(fadeAmount(THRESHOLD_8_M, view(8000))).toBe(1)
    expect(fadeAmount(THRESHOLD_8_M, view(8001))).toBe(0)
  })

  it('a range is fully faded at near and closer, solid at far and beyond, linear between', () => {
    expect(fadeAmount(RANGE_6_TO_12_M, view(0))).toBe(1)
    expect(fadeAmount(RANGE_6_TO_12_M, view(6000))).toBe(1)
    expect(fadeAmount(RANGE_6_TO_12_M, view(9000))).toBeCloseTo(0.5)
    expect(fadeAmount(RANGE_6_TO_12_M, view(10_500))).toBeCloseTo(0.25)
    expect(fadeAmount(RANGE_6_TO_12_M, view(12_000))).toBe(0)
    expect(fadeAmount(RANGE_6_TO_12_M, view(60_000))).toBe(0)
  })

  it('a range whose far end is not beyond its near end acts as a threshold at near', () => {
    const rule: DistanceFadeRule = { ...THRESHOLD_8_M, shape: { kind: 'range', near: 8, far: 8 } }
    expect(fadeAmount(rule, view(8000))).toBe(1)
    expect(fadeAmount(rule, view(8001))).toBe(0)
    const reversed: DistanceFadeRule = {
      ...THRESHOLD_8_M,
      shape: { kind: 'range', near: 8, far: 2 },
    }
    expect(fadeAmount(reversed, view(7000))).toBe(1)
    expect(fadeAmount(reversed, view(9000))).toBe(0)
  })

  it('a zero threshold fades only a camera at the run itself', () => {
    const rule: DistanceFadeRule = { ...THRESHOLD_8_M, shape: { kind: 'threshold', at: 0 } }
    expect(fadeAmount(rule, view(0))).toBe(1)
    expect(fadeAmount(rule, view(1))).toBe(0)
  })

  it('a relative scale reads the numbers as multiples of the building diagonal', () => {
    const rule: DistanceFadeRule = {
      ...THRESHOLD_8_M,
      scale: 'relative',
      shape: { kind: 'range', near: 0.5, far: 1.5 },
    }
    expect(fadeAmount(rule, view(5000))).toBe(1)
    expect(fadeAmount(rule, view(10_000))).toBeCloseTo(0.5)
    expect(fadeAmount(rule, view(15_000))).toBe(0)
  })
})

describe('measuredDistanceMm, the measures', () => {
  const geometry = { run: RUN_BOX, building: BUILDING_BOX, orbitTarget: { x: 5000, y: 0, z: 0 } }
  const camera = { x: 2000, y: 1000, z: 8000 }

  it('the run measure reads the nearest point of the run box', () => {
    expect(measuredDistanceMm('run', camera, geometry)).toBe(7900)
  })

  it('the building measure reads the nearest point of the building box', () => {
    expect(measuredDistanceMm('building', camera, geometry)).toBe(5000)
  })

  it('the orbit-target measure reads the straight line to the target', () => {
    expect(measuredDistanceMm('orbit-target', camera, geometry)).toBeCloseTo(
      Math.hypot(3000, 1000, 8000),
    )
  })

  it('a missing building box or orbit target reads as infinitely far', () => {
    const empty = { run: RUN_BOX, building: null, orbitTarget: null }
    expect(measuredDistanceMm('building', camera, empty)).toBe(Number.POSITIVE_INFINITY)
    expect(measuredDistanceMm('orbit-target', camera, empty)).toBe(Number.POSITIVE_INFINITY)
  })

  it('a camera inside a box is at distance zero from it', () => {
    expect(distanceToBoundsMm({ x: 100, y: 100, z: 0 }, RUN_BOX)).toBe(0)
  })

  it('the diagonal of a box is its three-dimensional length, and 0 without a box', () => {
    expect(boundsDiagonalMm(BUILDING_BOX)).toBeCloseTo(Math.hypot(10_000, 2400, 10_000))
    expect(boundsDiagonalMm(null)).toBe(0)
  })
})

describe('opacity and click-through', () => {
  it('maps the amount from the solid opacity to today faded opacity', () => {
    expect(opacityAtAmount(0, 1)).toBe(1)
    expect(opacityAtAmount(1, 1)).toBe(TODAY_FADED_OPACITY)
    expect(opacityAtAmount(0.5, 1)).toBeCloseTo(0.55)
    expect(opacityAtAmount(-1, 0.8)).toBe(0.8)
    expect(opacityAtAmount(2, 0.8)).toBe(TODAY_FADED_OPACITY)
  })

  it('lets a click through from half faded on', () => {
    expect(CLICK_THROUGH_AMOUNT).toBe(0.5)
    expect(clickPassesThrough(0.49)).toBe(false)
    expect(clickPassesThrough(0.5)).toBe(true)
    expect(clickPassesThrough(1)).toBe(true)
  })
})

describe('describeDistanceFadeRule', () => {
  it('writes the settings in one compact line', () => {
    const rule: DistanceFadeRule = { ...RANGE_6_TO_12_M, combination: 'direction-and-distance' }
    expect(describeDistanceFadeRule(rule)).toBe(
      'measure=run absolute, shape=range 6 m to 12 m, combine=direction+distance, ' +
        'click-through at amount 0.5 (opacity 0.55 or less)',
    )
  })

  it('names a relative threshold in diagonals', () => {
    const rule: DistanceFadeRule = {
      measure: 'orbit-target',
      scale: 'relative',
      shape: { kind: 'threshold', at: 1.2 },
      combination: 'direction',
    }
    expect(describeDistanceFadeRule(rule)).toBe(
      'measure=orbit-target relative, shape=threshold 1.2 diagonals, combine=direction, ' +
        'click-through at amount 0.5 (opacity 0.55 or less)',
    )
  })
})
