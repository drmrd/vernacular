import { describe, it, expect } from 'vitest'
import {
  DEFAULT_IMPERIAL_PREFERENCES,
  DEFAULT_METRIC_PREFERENCES,
  MM_PER_INCH,
  feetToMillimeters,
  parseLength,
} from '../../core'
import { scaleBar } from './scale-bar'
import { ZOOM_SWEEP } from './zoom-sweep-test-support'

const TARGET_PX = 80
// The widest ratio between one step of the bar and the next, from 2 ft to 5 ft.
const WIDEST_STEP_RATIO = 2.5

describe('scaleBar', () => {
  it('fills the target width when a round meter count fits it exactly', () => {
    // 100 px at 0.1 px/mm spans 1000 mm = 1 m, a round value that fits exactly.
    const bar = scaleBar(0.1, DEFAULT_METRIC_PREFERENCES, 100)

    expect(bar.lengthPx).toBe(100)
    expect(bar.label).toBe('1.00 m')
  })

  it('rounds down to the largest 1-2-5 value not exceeding the target width', () => {
    // 250 px at 0.1 px/mm spans 2.5 m; the nicest value that still fits is 2 m.
    const bar = scaleBar(0.1, DEFAULT_METRIC_PREFERENCES, 250)

    expect(bar.lengthPx).toBe(200)
    expect(bar.label).toBe('2.00 m')
  })

  it('drops to a sub-meter form when no whole meter fits', () => {
    // 40 px at 0.1 px/mm spans 0.4 m; the nicest value that fits is 0.2 m.
    const bar = scaleBar(0.1, DEFAULT_METRIC_PREFERENCES, 40)

    expect(bar.lengthPx).toBeCloseTo(20, 6)
    expect(bar.label).toBe('20.0 cm')
  })

  it('measures the bar in whole feet for an imperial project', () => {
    // 100 px at 0.1 px/mm spans about 3.28 ft; the nicest value that fits is 2 ft.
    const bar = scaleBar(0.1, DEFAULT_IMPERIAL_PREFERENCES, 100)

    expect(bar.lengthPx).toBeCloseTo(feetToMillimeters(2) * 0.1, 6)
    expect(bar.label).toBe("2'")
  })
})

describe('the imperial scale bar below one foot', () => {
  it.each([
    { scale: 0.5, targetPx: TARGET_PX, label: '6"', inches: 6 },
    { scale: 1, targetPx: TARGET_PX, label: '3"', inches: 3 },
    { scale: 1.5, targetPx: TARGET_PX, label: '2"', inches: 2 },
    { scale: 2.5, targetPx: TARGET_PX, label: '1"', inches: 1 },
    { scale: 4, targetPx: TARGET_PX, label: '1/2"', inches: 0.5 },
    { scale: 4, targetPx: 40, label: '1/4"', inches: 0.25 },
    { scale: 4, targetPx: 20, label: '1/8"', inches: 0.125 },
    // No step fits 8 px, so the smallest one shows, 12.7 px wide.
    { scale: 4, targetPx: 8, label: '1/8"', inches: 0.125 },
    // 101.6 px is exactly one inch here.
    { scale: 4, targetPx: 101.6, label: '1"', inches: 1 },
  ])(
    'measures $label in $targetPx px at a scale of $scale',
    ({ scale, targetPx, label, inches }) => {
      const bar = scaleBar(scale, DEFAULT_IMPERIAL_PREFERENCES, targetPx)

      expect(bar.label).toBe(label)
      expect(bar.lengthPx).toBeCloseTo(inches * MM_PER_INCH * scale, 6)
    },
  )

  it('states the exact length of the longest step that fits, at every zoom', () => {
    for (const scale of ZOOM_SWEEP) {
      const bar = scaleBar(scale, DEFAULT_IMPERIAL_PREFERENCES, TARGET_PX)

      expect(parseLength(bar.label) * scale, `scale ${scale}`).toBeCloseTo(bar.lengthPx, 6)
      expect(bar.lengthPx, `scale ${scale}`).toBeLessThanOrEqual(TARGET_PX)
      expect(bar.lengthPx, `scale ${scale}`).toBeGreaterThanOrEqual(TARGET_PX / WIDEST_STEP_RATIO)
    }
  })
})
