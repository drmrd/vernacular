import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ObservationInstant, Site } from '../../core'
import { SceneHarnessView, type HarnessEnvironment } from './scene-harness-view'
import { resetHarness } from './scene-harness-view-test-support'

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
// A WebGL 2 device: with no stored quality, the level it supports is the plain level.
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
  it('turns the occlusion pass off in daylight at the level a WebGL 2 device supports', () => {
    render(<SceneHarnessView environment={DAYLIGHT} />)

    expect(occlusionGates.length).toBeGreaterThan(0)
    expect(occlusionGates.every((gate) => !gate)).toBe(true)
  })
})
