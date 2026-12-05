import { describe, it, expect } from 'vitest'
import { harnessEnvironmentState, resolveHarnessScene } from './harness-environment'

describe('harnessEnvironmentState raised-furniture', () => {
  it('resolves raised-furniture to equinox noon at the canonical site with the raised furniture fixture', () => {
    expect(harnessEnvironmentState('raised-furniture')).toMatchObject({
      site: {
        latLong: { latitude: 40, longitude: -75 },
        northBearing: 0,
        timezone: 'America/New_York',
      },
      observedAt: { date: '2026-03-20', minutesSinceMidnight: 720 },
      realistic: true,
      scene: 'furniture-raised',
    })
  })

  it('resolves the scene parameter raised-furniture to the raised furniture fixture', () => {
    expect(resolveHarnessScene('raised-furniture')).toBe('furniture-raised')
  })
})
