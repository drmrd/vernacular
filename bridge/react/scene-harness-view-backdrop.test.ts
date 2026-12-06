import { cleanup, render } from '@testing-library/react'
import { createElement, type Attributes, type ComponentProps } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Site } from '../../core'
import { SceneHarnessView, type HarnessEnvironment } from './scene-harness-view'

// The harness runs the real SceneLighting here. Only the engine's provider, which needs a GPU
// scene, is a recording stand-in, so the options it receives are what the view would draw with:
// a paper backdrop reaches the scene only through them.
const provider = vi.hoisted(() => ({ options: [] as unknown[] }))

vi.mock('../../engine', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../engine')>()),
  applyToneMappingOperator: () => {},
  // Class exports legitimately keep their PascalCase names in the mock.
  // eslint-disable-next-line @typescript-eslint/naming-convention
  SolarLightingProvider: class {
    constructor(options: unknown) {
      provider.options.push(options)
    }
    apply() {}
    update() {}
    dispose() {}
  },
}))
vi.mock('./use-ground-texture', async () =>
  (await import('./scene-harness-view-test-support')).groundTextureModule(),
)
vi.mock('@react-three/fiber', async () =>
  (await import('./scene-harness-view-test-support')).fiberModule(),
)
vi.mock('./scene-renderer-canvas', async () =>
  (await import('./scene-harness-view-test-support')).rendererCanvasModule(),
)
vi.mock('./fit-camera', async () =>
  (await import('./scene-harness-view-test-support')).cameraModule(),
)

beforeEach(() => {
  provider.options.length = 0
})

afterEach(cleanup)

const PAPER = '#fbf7ef'

const SITE: Site = {
  latLong: { latitude: 40, longitude: -75 },
  northBearing: 0,
  timezone: 'America/New_York',
}

const REALISTIC: HarnessEnvironment = {
  site: SITE,
  observedAt: { date: '2026-06-21', minutesSinceMidnight: 540 },
  realistic: true,
}

function drawHarness(props: Attributes & ComponentProps<typeof SceneHarnessView>): void {
  render(createElement(SceneHarnessView, props))
}

describe('SceneHarnessView paper backdrop', () => {
  it('draws the paper backdrop for a drafting harness', () => {
    drawHarness({ backdrop: PAPER })

    expect(provider.options).toContainEqual(expect.objectContaining({ backdrop: PAPER }))
  })

  it('draws no paper backdrop for a realistic harness, which shows its sky instead', () => {
    drawHarness({ backdrop: PAPER, environment: REALISTIC })

    expect(provider.options.length).toBeGreaterThan(0)
    expect(provider.options).toContainEqual(expect.objectContaining({ sky: true }))
    for (const options of provider.options) {
      expect(options).not.toHaveProperty('backdrop')
    }
  })
})
