import { describe, it, expect } from 'vitest'
import { computeEnvironmentLighting, utcOffsetMinutesFor } from '../core'
import { harnessEnvironmentState, resolveHarnessScene } from './harness-environment'

const equinoxNoon = { date: '2026-03-20', minutesSinceMidnight: 720 }
const canonicalSite = {
  latLong: { latitude: 40, longitude: -75 },
  northBearing: 0,
  timezone: 'America/New_York',
}

// The shell's clear volume in world coordinates; planToWorld maps plan (x, y) to world (x, height, -y).
const SHELL_CLEAR_VOLUME = { minX: 60, maxX: 3940, minZ: -2940, maxZ: -60, minY: 0, maxY: 2600 }
// The south window's glass in the wall plane (world z 0): plan x 300..1300, 900..2100 mm up.
const SOUTH_WINDOW_GLASS = { minX: 300, maxX: 1300, minY: 900, maxY: 2100 }

describe('harnessEnvironmentState south-window-light', () => {
  const state = harnessEnvironmentState('south-window-light')

  it('resolves to the equinox-noon instant at the canonical site with the south-window shell', () => {
    expect(state).toMatchObject({
      site: canonicalSite,
      observedAt: equinoxNoon,
      realistic: true,
      scene: 'shell-south-window',
    })
    expect(state).not.toHaveProperty('cloudCover')
    expect(state).not.toHaveProperty('colorCheck')
  })

  it('places the camera inside the shell so the frame shows the room from inside', () => {
    const position = state?.cameraPose?.position

    expect(position).toBeDefined()
    expect(position?.x).toBeGreaterThanOrEqual(SHELL_CLEAR_VOLUME.minX)
    expect(position?.x).toBeLessThanOrEqual(SHELL_CLEAR_VOLUME.maxX)
    expect(position?.z).toBeGreaterThanOrEqual(SHELL_CLEAR_VOLUME.minZ)
    expect(position?.z).toBeLessThanOrEqual(SHELL_CLEAR_VOLUME.maxZ)
    expect(position?.y).toBeGreaterThanOrEqual(SHELL_CLEAR_VOLUME.minY)
    expect(position?.y).toBeLessThanOrEqual(SHELL_CLEAR_VOLUME.maxY)
  })

  it('aims the camera at a floor point that the sun reaches through the south window glass', () => {
    const target = state?.cameraPose?.target
    const sun = computeEnvironmentLighting({
      latLong: canonicalSite.latLong,
      northBearing: canonicalSite.northBearing,
      utcOffsetMinutes: utcOffsetMinutesFor(canonicalSite.timezone, equinoxNoon.date),
      observedAt: equinoxNoon,
      cloudCover: 0,
    }).sunDirection

    expect(target).toBeDefined()
    if (target === undefined) return
    const distanceToWallPlane = -target.z / sun.z
    const hitX = target.x + sun.x * distanceToWallPlane
    const hitHeight = target.y + sun.y * distanceToWallPlane

    expect(target.y).toBe(0)
    expect(hitX).toBeGreaterThanOrEqual(SOUTH_WINDOW_GLASS.minX)
    expect(hitX).toBeLessThanOrEqual(SOUTH_WINDOW_GLASS.maxX)
    expect(hitHeight).toBeGreaterThanOrEqual(SOUTH_WINDOW_GLASS.minY)
    expect(hitHeight).toBeLessThanOrEqual(SOUTH_WINDOW_GLASS.maxY)
  })

  it('pairs with the south-window shell fixture', () => {
    expect(resolveHarnessScene('south-window-light')).toBe('shell-south-window')
  })
})
