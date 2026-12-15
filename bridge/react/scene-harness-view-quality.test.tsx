import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { qualitySettingsFor, type ObservationInstant, type Site } from '../../core'
import { SceneHarnessView, type HarnessEnvironment } from './scene-harness-view'
import { harness, resetHarness } from './scene-harness-view-test-support'

vi.mock('./use-ground-texture', async () =>
  (await import('./scene-harness-view-test-support')).groundTextureModule(),
)
vi.mock('@react-three/fiber', async () =>
  (await import('./scene-harness-view-test-support')).fiberModule(),
)
vi.mock('./scene-renderer-canvas', async () =>
  (await import('./scene-harness-view-test-support')).rendererCanvasModule(),
)
vi.mock('./use-ambient-occlusion', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./use-ambient-occlusion')>()
  return {
    ...actual,
    useAmbientOcclusion: (...args: Parameters<typeof actual.useAmbientOcclusion>) => {
      occlusionGates.push(args[0])
      return actual.useAmbientOcclusion(...args)
    },
  }
})
vi.mock('./scene-lighting', async () =>
  (await import('./scene-harness-view-test-support')).lightingModule(),
)
vi.mock('./fit-camera', async () =>
  (await import('./scene-harness-view-test-support')).cameraModule(),
)
// The harness does not follow the device: a WebGL 2 device would take the plain level in the
// live view, and the harness must still render at the level it names.
vi.mock('../../engine', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../engine')>()),
  detectRenderBackend: () => 'webgl2',
}))

// The first argument each render passed to the occlusion hook: the harness's gate.
const occlusionGates = vi.hoisted((): boolean[] => [])

beforeEach(() => {
  resetHarness()
  occlusionGates.length = 0
})

afterEach(cleanup)

const SITE: Site = {
  latLong: { latitude: 40, longitude: -75 },
  northBearing: 0,
  timezone: 'America/New_York',
}

const OBSERVED_AT: ObservationInstant = { date: '2026-03-20', minutesSinceMidnight: 720 }

const DAYLIGHT: HarnessEnvironment = { site: SITE, observedAt: OBSERVED_AT, realistic: true }

describe('the scene harness quality level', () => {
  it('renders at the full level when no level is named, whatever the render backend', () => {
    render(<SceneHarnessView environment={DAYLIGHT} />)

    expect(harness.lightingProps?.qualitySettings).toEqual(qualitySettingsFor('full'))
  })

  it('renders at the plain level when the plain level is named', () => {
    render(<SceneHarnessView environment={DAYLIGHT} quality="plain" />)

    expect(harness.lightingProps?.qualitySettings).toEqual(qualitySettingsFor('plain'))
  })

  it('turns the occlusion pass off at the plain level in daylight', () => {
    render(<SceneHarnessView environment={DAYLIGHT} quality="plain" />)

    expect(occlusionGates.length).toBeGreaterThan(0)
    expect(occlusionGates.every((gate) => !gate)).toBe(true)
  })

  it('turns the occlusion pass on at the full level in daylight', () => {
    render(<SceneHarnessView environment={DAYLIGHT} quality="full" />)

    expect(occlusionGates.length).toBeGreaterThan(0)
    expect(occlusionGates.every((gate) => gate)).toBe(true)
  })
})
