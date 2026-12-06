import { act, cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resolvedAsset, surfaceKey, surfaceTint, tiledImageTreatment } from '../../core'
import type { SurfaceTreatment } from '../../core'
import type { AssetService } from '../../session'
import { AssetRegistryProvider } from './asset-registry-context'
import { SceneHarnessView } from './scene-harness-view'
import {
  harness,
  readiness,
  resetHarness,
  runSettleAndReadyFrames,
  settleLighting,
} from './scene-harness-view-test-support'
import {
  holdableSource,
  reference,
  settleTextureLoad,
  source,
  stubImageDecoding,
} from './use-ground-texture-test-support'

vi.mock('./use-ground-texture', async () =>
  (await import('./scene-harness-view-test-support')).groundTextureModule(),
)
vi.mock('@react-three/fiber', async () =>
  (await import('./scene-harness-view-test-support')).fiberModule(),
)
vi.mock('./scene-renderer-canvas', async () =>
  (await import('./scene-harness-view-test-support')).rendererCanvasModule(),
)
vi.mock('./scene-lighting', async () =>
  (await import('./scene-harness-view-test-support')).lightingModule(),
)
vi.mock('./fit-camera', async () =>
  (await import('./scene-harness-view-test-support')).cameraModule(),
)
vi.mock('../../engine', async (importOriginal) =>
  (await import('./scene-harness-view-test-support')).engineWithCountedFrames(
    await importOriginal<typeof import('../../engine')>(),
  ),
)

// One object for every render, as the app's paint resolver gives one, so the scene is built once.
const FLOOR_PAINT: Record<string, SurfaceTreatment> = {
  [surfaceKey({ kind: 'floor', floorId: 'demo' })]: tiledImageTreatment(reference, {
    tint: surfaceTint(undefined),
  }),
}

function registryOf(textureSource: typeof source): AssetService {
  return {
    ...textureSource,
    list: async () => [],
    catalog: async () => [],
    textures: async () => [],
    thumbnail: async () => undefined,
  }
}

function renderHarness(textureSource: typeof source): void {
  const wrap = (children: ReactNode) => (
    <AssetRegistryProvider registry={registryOf(textureSource)}>{children}</AssetRegistryProvider>
  )
  render(wrap(<SceneHarnessView paint={FLOOR_PAINT} />))
}

function surfaceTexturesStatus(): string | null {
  return screen.getByTestId('scene-harness').getAttribute('data-surface-textures')
}

beforeEach(() => {
  resetHarness()
  harness.groundTexture = { status: 'failed' }
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('the harness with a tiled-image finish', () => {
  it('the harness is not ready while a surface texture loads', async () => {
    stubImageDecoding()
    const held = holdableSource()
    const loading = held.hold(reference)
    renderHarness(held.source)
    await settleLighting()

    runSettleAndReadyFrames()

    expect(readiness()).toBe('false')
    expect(surfaceTexturesStatus()).toBe('loading')

    loading.settle(resolvedAsset(new TextEncoder().encode('brick image'), reference.scope))
    await settleTextureLoad()
    runSettleAndReadyFrames()
    await act(async () => {})

    expect(surfaceTexturesStatus()).toBe('ready')
    expect(readiness()).toBe('true')
  })

  it('the harness is ready, with status failed, when a surface texture cannot load', async () => {
    renderHarness({ ...source, describe: async () => undefined })
    await settleLighting()
    await settleTextureLoad()

    runSettleAndReadyFrames()

    expect(surfaceTexturesStatus()).toBe('failed')
    expect(readiness()).toBe('true')
  })
})
