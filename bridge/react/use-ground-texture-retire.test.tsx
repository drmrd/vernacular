import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import type { AssetReference } from '../../core'
import { useGroundTexture, type RetireTexture } from './use-ground-texture'
import {
  drainTasks,
  otherReference,
  reference,
  source,
  stubImageDecoding,
} from './use-ground-texture-test-support'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

async function settleTextureLoad(): Promise<void> {
  await act(async () => {
    await drainTasks()
  })
}

async function replaceTexture(retire?: RetireTexture): Promise<void> {
  const { rerender } = renderHook(
    ({ asset }: { asset: AssetReference }) => useGroundTexture(asset, source, retire),
    { initialProps: { asset: reference } },
  )
  await settleTextureLoad()
  rerender({ asset: otherReference })
  await settleTextureLoad()
}

describe('useGroundTexture when its reference changes', () => {
  it('closes the replaced texture at once without a retire function', async () => {
    const decoded = stubImageDecoding()

    await replaceTexture()

    expect(decoded).toHaveLength(2)
    expect(decoded[0]?.close).toHaveBeenCalledTimes(1)
    expect(decoded[1]?.close).not.toHaveBeenCalled()
  })

  it('hands the closing of the replaced texture to the retire function', async () => {
    const decoded = stubImageDecoding()
    const retired: Array<() => void> = []

    await replaceTexture((free) => {
      retired.push(free)
    })

    expect(decoded).toHaveLength(2)
    expect(decoded[0]?.close).not.toHaveBeenCalled()
    expect(retired).toHaveLength(1)
    retired[0]?.()
    expect(decoded[0]?.close).toHaveBeenCalledTimes(1)
    expect(decoded[1]?.close).not.toHaveBeenCalled()
  })
})
