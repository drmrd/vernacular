import { describe, it, expect } from 'vitest'
import { SNAP_PIXEL_TOLERANCE } from './snap'
import {
  DEFAULT_SNAP_PREFERENCES,
  setSnapEnabled,
  setSnapPixelRadius,
  toggleSnapKind,
} from './snap-preferences'
import { buildSnapContext } from './snap-context'

const baseInputs = { walls: [], viewport: { scale: 2 }, origin: undefined }

describe('buildSnapContext', () => {
  it('derives the world tolerance from the preference radius and the zoom', () => {
    const context = buildSnapContext(baseInputs, DEFAULT_SNAP_PREFERENCES)
    expect(context.toleranceMm).toBe(SNAP_PIXEL_TOLERANCE / 2)
  })

  it('uses a custom radius preference for the tolerance', () => {
    const context = buildSnapContext(
      { walls: [], viewport: { scale: 1 }, origin: undefined },
      setSnapPixelRadius(DEFAULT_SNAP_PREFERENCES, 24),
    )
    expect(context.toleranceMm).toBe(24)
  })

  it('passes the master flag through and disables underlay-corner tracing by default', () => {
    const context = buildSnapContext(baseInputs, DEFAULT_SNAP_PREFERENCES)
    expect(context.enabled).toBe(true)
    expect([...(context.disabledKinds ?? [])]).toEqual(['trace'])
  })

  it('turns the master off when the preference is off', () => {
    const context = buildSnapContext(baseInputs, setSnapEnabled(DEFAULT_SNAP_PREFERENCES, false))
    expect(context.enabled).toBe(false)
  })

  it('marks a toggled-off kind as disabled', () => {
    const context = buildSnapContext(baseInputs, toggleSnapKind(DEFAULT_SNAP_PREFERENCES, 'grid'))
    expect(context.disabledKinds?.has('grid')).toBe(true)
    expect(context.disabledKinds?.has('endpoint')).toBe(false)
  })

  it('carries the origin when drawing and has no origin key when idle', () => {
    const origin = { x: 10, y: 20 }

    expect(buildSnapContext({ ...baseInputs, origin }, DEFAULT_SNAP_PREFERENCES).origin).toEqual(
      origin,
    )
    expect('origin' in buildSnapContext(baseInputs, DEFAULT_SNAP_PREFERENCES)).toBe(false)
  })

  it('carries the open vertices of a run and has no such key when there are none', () => {
    const openVertices = [{ x: 0, y: 0 }]

    const withVertices = buildSnapContext({ ...baseInputs, openVertices }, DEFAULT_SNAP_PREFERENCES)
    const withNone = buildSnapContext({ ...baseInputs, openVertices: [] }, DEFAULT_SNAP_PREFERENCES)

    expect(withVertices.openVertices).toEqual(openVertices)
    expect('openVertices' in withNone).toBe(false)
  })

  it('carries the trace points of an underlay and has no such key when there are none', () => {
    const tracePoints = [{ x: 5, y: 6 }]

    const withPoints = buildSnapContext({ ...baseInputs, tracePoints }, DEFAULT_SNAP_PREFERENCES)
    const withNone = buildSnapContext({ ...baseInputs, tracePoints: [] }, DEFAULT_SNAP_PREFERENCES)

    expect(withPoints.tracePoints).toEqual(tracePoints)
    expect('tracePoints' in withNone).toBe(false)
  })

  it('carries the free angle when held and has no such key when released or absent', () => {
    const held = buildSnapContext({ ...baseInputs, freeAngle: true }, DEFAULT_SNAP_PREFERENCES)
    const released = buildSnapContext({ ...baseInputs, freeAngle: false }, DEFAULT_SNAP_PREFERENCES)

    expect(held.freeAngle).toBe(true)
    expect('freeAngle' in released).toBe(false)
    expect('freeAngle' in buildSnapContext(baseInputs, DEFAULT_SNAP_PREFERENCES)).toBe(false)
  })
})
