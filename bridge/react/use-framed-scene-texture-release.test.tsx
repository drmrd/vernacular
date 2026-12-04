import { describe, it, expect, afterEach, vi } from 'vitest'
import { renderHook, act, cleanup } from '@testing-library/react'

import type { AssetReference } from '../../core'
import { useFramedScene } from './use-framed-scene'
import { framedSceneEnvironment } from './use-framed-scene-test-support'
import { useGroundTexture } from './use-ground-texture'
import {
  drainTasks,
  otherReference,
  reference,
  source,
  stubImageDecoding,
} from './use-ground-texture-test-support'

// The ground grass hook is replaced by one that loads a reference the test holds, through the
// real useGroundTexture and the retire function useFramedScene hands it.
let shownReference: AssetReference = reference

vi.mock('./use-ground-grass', () => ({
  useGroundGrass: (retire?: (free: () => void) => void) =>
    useGroundTexture(shownReference, source, retire),
}))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  shownReference = reference
})

const MOVED_PARTITION_X_MM = 4000

async function settleTextureLoad(): Promise<void> {
  await act(async () => {
    await drainTasks()
  })
}

describe('a replaced ground texture with a scene attached', () => {
  it('stays open after the commit and is closed once the new scene is attached', async () => {
    const decoded = stubImageDecoding()
    const env = framedSceneEnvironment()
    const { result } = renderHook(() => useFramedScene(), { wrapper: env.wrapper })
    await settleTextureLoad()
    expect(decoded).toHaveLength(1)
    let detach = () => {}
    act(() => {
      detach = result.current.onSceneAttached(result.current.framed)
    })

    act(() => {
      shownReference = otherReference
      env.movePartitionTo(MOVED_PARTITION_X_MM)
    })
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

  it('is closed after the commit when only the texture changes and no new scene is attached', async () => {
    const decoded = stubImageDecoding()
    const env = framedSceneEnvironment()
    const { result, rerender } = renderHook(() => useFramedScene(), { wrapper: env.wrapper })
    await settleTextureLoad()
    act(() => {
      result.current.onSceneAttached(result.current.framed)
    })
    const attached = result.current.framed

    shownReference = otherReference
    rerender()
    await settleTextureLoad()

    expect(result.current.framed).toBe(attached)
    expect(decoded).toHaveLength(2)
    expect(decoded[0]?.close).toHaveBeenCalledTimes(1)
    expect(decoded[1]?.close).not.toHaveBeenCalled()
  })

  it('is closed a microtask after unmount while it still waits for an attach', async () => {
    const decoded = stubImageDecoding()
    const env = framedSceneEnvironment()
    const { result, unmount } = renderHook(() => useFramedScene(), { wrapper: env.wrapper })
    await settleTextureLoad()
    act(() => {
      result.current.onSceneAttached(result.current.framed)
    })
    act(() => {
      shownReference = otherReference
      env.movePartitionTo(MOVED_PARTITION_X_MM)
    })
    await settleTextureLoad()
    expect(decoded).toHaveLength(2)
    expect(decoded[0]?.close).not.toHaveBeenCalled()

    unmount()
    await Promise.resolve()

    expect(decoded[0]?.close).toHaveBeenCalledTimes(1)
  })
})
