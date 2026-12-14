import { describe, it, expect, afterEach, vi } from 'vitest'
import { renderHook, act, cleanup } from '@testing-library/react'
import type { ReactNode } from 'react'

import type { AssetService } from '../../session'
import {
  assignSurfaceTreatment,
  colorFromHex,
  tiledImageTreatment,
  type SurfaceRef,
} from '../../core'
import { AssetRegistryProvider } from './asset-registry-context'
import { useFramedScene } from './use-framed-scene'
import { FLOOR_ID, framedSceneEnvironment } from './use-framed-scene-test-support'
import {
  reference,
  settleTextureLoad,
  source,
  stubImageDecoding,
} from './use-ground-texture-test-support'

// The lawn texture is kept out, so the only bitmap in play is the finish's.
vi.mock('./use-ground-grass', () => ({ useGroundGrass: () => ({ status: 'failed' }) }))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function registryService(): AssetService {
  return {
    ...source,
    list: async () => [],
    catalog: async () => [],
    textures: async () => [],
    thumbnail: async () => undefined,
  }
}

const floor: SurfaceRef = { kind: 'floor', floorId: FLOOR_ID }
const finish = tiledImageTreatment(reference, { tint: colorFromHex('#aa6644') })

function imageFinishEnvironment() {
  const env = framedSceneEnvironment()
  let registry = registryService()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AssetRegistryProvider registry={registry}>{env.wrapper({ children })}</AssetRegistryProvider>
  )
  return {
    env,
    wrapper,
    showImageFinish() {
      act(() => env.session.dispatch(assignSurfaceTreatment(floor, finish)))
    },
    replaceRegistry() {
      registry = registryService()
    },
  }
}

describe('a replaced surface texture with a scene attached', () => {
  it('stays open after the registry changes and is closed once the new scene is attached', async () => {
    const decoded = stubImageDecoding()
    const { wrapper, showImageFinish, replaceRegistry } = imageFinishEnvironment()
    const { result, rerender } = renderHook(() => useFramedScene(), { wrapper })
    showImageFinish()
    await settleTextureLoad()
    expect(result.current.surfaceTextures).toBe('ready')
    expect(decoded).toHaveLength(1)
    let detach = () => {}
    act(() => {
      detach = result.current.onSceneAttached(result.current.framed)
    })

    replaceRegistry()
    rerender()
    await settleTextureLoad()

    expect(decoded).toHaveLength(2)
    expect(decoded[0]?.close).not.toHaveBeenCalled()

    detach()
    act(() => {
      result.current.onSceneAttached(result.current.framed)
    })

    expect(decoded[0]?.close).toHaveBeenCalledTimes(1)
    expect(decoded[1]?.close).not.toHaveBeenCalled()
  })

  it('is closed a microtask after unmount, not during it, while the scene still draws it', async () => {
    const decoded = stubImageDecoding()
    const { wrapper, showImageFinish } = imageFinishEnvironment()
    const { result, unmount } = renderHook(() => useFramedScene(), { wrapper })
    showImageFinish()
    await settleTextureLoad()
    act(() => {
      result.current.onSceneAttached(result.current.framed)
    })
    expect(decoded).toHaveLength(1)

    unmount()
    expect(decoded[0]?.close).not.toHaveBeenCalled()
    await Promise.resolve()

    expect(decoded[0]?.close).toHaveBeenCalledTimes(1)
  })
})
