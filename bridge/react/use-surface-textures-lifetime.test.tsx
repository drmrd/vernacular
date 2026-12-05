import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Activity } from 'react'
import { act, cleanup, render, renderHook, waitFor } from '@testing-library/react'
import { resolvedAsset } from '../../core'
import type { AssetReference } from '../../core'
import { Texture } from '../../engine/testing'
import type { SurfaceImageAssignments } from './surface-images'
import type { TextureSource } from './texture-cache'
import type { RetireTexture } from './use-ground-texture'
import {
  drainTasks,
  holdableSource,
  otherReference,
  reference,
  source,
  stubImageDecoding,
  type FakeBitmap,
} from './use-ground-texture-test-support'
import { useSurfaceTextures, type SurfaceTextures } from './use-surface-textures'

type Frame = {
  assignments: SurfaceImageAssignments
  textureSource: TextureSource
  retire?: RetireTexture | undefined
}

function assign(...references: AssetReference[]): SurfaceImageAssignments {
  return Object.fromEntries(
    references.map((texture, index) => [`surface-${index}`, { texture, rotationDeg: 0 }]),
  )
}

function frame(
  assignments: SurfaceImageAssignments,
  textureSource: TextureSource = source,
  retire?: RetireTexture,
): Frame {
  return { assignments, textureSource, retire }
}

/** A hook callback that records every result the hook returns, in render order. */
function recordedHook(received: SurfaceTextures[]) {
  return ({ assignments, textureSource, retire }: Frame): SurfaceTextures => {
    const textures = useSurfaceTextures(assignments, textureSource, retire)
    received.push(textures)
    return textures
  }
}

function handedOut(received: SurfaceTextures[]): unknown[] {
  return received.flatMap(({ images }) =>
    Object.values(images).map(({ appearance }) => appearance.texture),
  )
}

function closeCounts(decoded: FakeBitmap[]): number[] {
  return decoded.map((bitmap) => bitmap.close.mock.calls.length)
}

async function settleTextureLoad(): Promise<void> {
  await act(async () => {
    await drainTasks()
  })
}

let decoded: FakeBitmap[]

beforeEach(() => {
  decoded = stubImageDecoding()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('useSurfaceTextures under StrictMode', () => {
  it('becomes ready, hands out no freed texture while mounted, and frees each one on unmount', async () => {
    const disposeTexture = vi.spyOn(Texture.prototype, 'dispose')
    const received: SurfaceTextures[] = []
    const view = renderHook(recordedHook(received), {
      initialProps: frame(assign(reference, otherReference)),
      reactStrictMode: true,
    })

    await settleTextureLoad()

    expect(received[0]?.status).toBe('loading')
    expect(view.result.current.status).toBe('ready')
    const shown = handedOut(received)
    expect(shown.length).toBeGreaterThan(0)
    expect(shown.filter((texture) => disposeTexture.mock.contexts.includes(texture))).toEqual([])
    expect(closeCounts(decoded)).toEqual(decoded.map(() => 0))

    view.unmount()

    expect(decoded.length).toBeGreaterThan(0)
    expect(closeCounts(decoded)).toEqual(decoded.map(() => 1))
  })
})

describe('useSurfaceTextures across hide and show', () => {
  it('a view hidden and shown again under <Activity> loads fresh textures, never the freed ones', async () => {
    const disposeTexture = vi.spyOn(Texture.prototype, 'dispose')
    const received: SurfaceTextures[] = []
    const surfaces = assign(reference)
    function Probe() {
      received.push(useSurfaceTextures(surfaces, source))
      return null
    }
    const inMode = (mode: 'visible' | 'hidden') => (
      <Activity mode={mode}>
        <Probe />
      </Activity>
    )
    const view = render(inMode('visible'), { reactStrictMode: true })
    await waitFor(() => expect(received.at(-1)?.status).toBe('ready'))
    const freedAtHide = received.at(-1)?.images['surface-0']?.appearance.texture
    expect(freedAtHide).toBeInstanceOf(Texture)

    view.rerender(inMode('hidden'))
    await settleTextureLoad()
    expect(disposeTexture.mock.contexts).toContain(freedAtHide)

    const renderedBeforeShow = received.length
    view.rerender(inMode('visible'))
    await settleTextureLoad()

    const afterShow = received.slice(renderedBeforeShow)
    expect(handedOut(afterShow), 'the texture freed at hide').not.toContain(freedAtHide)
    expect(afterShow[0]?.status).toBe('loading')
    expect(afterShow.at(-1)?.status).toBe('ready')
    const shown = afterShow.at(-1)?.images['surface-0']?.appearance.texture
    expect(shown).toBeInstanceOf(Texture)
    expect(disposeTexture.mock.contexts).not.toContain(shown)
  })
})

describe('useSurfaceTextures when its source changes', () => {
  it('shows loading, never a freed texture, and frees the old textures once', async () => {
    const disposeTexture = vi.spyOn(Texture.prototype, 'dispose')
    const original = holdableSource()
    const replacement = holdableSource()
    const pending = replacement.hold(reference)
    const received: SurfaceTextures[] = []
    const view = renderHook(recordedHook(received), {
      initialProps: frame(assign(reference), original.source),
    })
    await settleTextureLoad()
    expect(view.result.current.status).toBe('ready')
    const oldTexture = view.result.current.images['surface-0']?.appearance.texture

    const renderedBeforeChange = received.length
    view.rerender(frame(assign(reference), replacement.source))

    const afterChange = received.slice(renderedBeforeChange)
    expect(afterChange.length).toBeGreaterThan(0)
    expect(afterChange.map(({ status }) => status)).toEqual(afterChange.map(() => 'loading'))
    expect(afterChange.map(({ images }) => images)).toEqual(afterChange.map(() => ({})))

    pending.settle(resolvedAsset(new Uint8Array([4, 5, 6]), reference.scope))
    await settleTextureLoad()

    expect(view.result.current.status).toBe('ready')
    const newTexture = view.result.current.images['surface-0']?.appearance.texture
    expect(newTexture).toBeInstanceOf(Texture)
    expect(newTexture).not.toBe(oldTexture)
    expect(disposeTexture.mock.contexts).not.toContain(newTexture)
    expect(disposeTexture.mock.contexts.filter((freed) => freed === oldTexture)).toHaveLength(1)
    expect(closeCounts(decoded)).toEqual([1, 0])
  })
})
