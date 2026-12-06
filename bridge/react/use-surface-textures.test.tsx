import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, renderHook } from '@testing-library/react'
import { missingAsset } from '../../core'
import type { SurfaceImageAssignments } from './surface-images'
import type { TextureSource } from './texture-cache'
import type { RetireTexture } from './use-ground-texture'
import {
  assign,
  otherReference,
  reference,
  settleTextureLoad,
  source,
  stubImageDecoding,
} from './use-ground-texture-test-support'
import { useSurfaceTextures } from './use-surface-textures'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

type Inputs = { assignments: SurfaceImageAssignments }

function mountSurfaces(
  assignments: SurfaceImageAssignments,
  textureSource: TextureSource = source,
  retire?: RetireTexture,
) {
  return renderHook(
    ({ assignments: current }: Inputs) => useSurfaceTextures(current, textureSource, retire),
    { initialProps: { assignments } as Inputs },
  )
}

describe('useSurfaceTextures', () => {
  it('a surface draws nothing until its texture is ready', async () => {
    stubImageDecoding()

    const view = mountSurfaces(assign(reference))

    expect(view.result.current.images).toEqual({})
    expect(view.result.current.status).toBe('loading')
    await settleTextureLoad()
    expect(Object.keys(view.result.current.images)).toEqual(['surface-0'])
    expect(view.result.current.images['surface-0']?.appearance.texture).toBeDefined()
    expect(view.result.current.status).toBe('ready')
  })

  it('two surfaces with one texture share one decode', async () => {
    const decoded = stubImageDecoding()
    const view = mountSurfaces(assign(reference, reference))

    await settleTextureLoad()

    const { images } = view.result.current
    expect(decoded).toHaveLength(1)
    expect(Object.keys(images)).toHaveLength(2)
    expect(images['surface-0']?.appearance.texture).toBe(images['surface-1']?.appearance.texture)
  })

  it('adding a second texture keeps the first one drawn', async () => {
    const decoded = stubImageDecoding()
    const view = mountSurfaces(assign(reference))
    await settleTextureLoad()
    const firstTexture = view.result.current.images['surface-0']?.appearance.texture

    view.rerender({ assignments: assign(reference, otherReference) })

    expect(view.result.current.images['surface-0']?.appearance.texture).toBe(firstTexture)
    await settleTextureLoad()
    expect(Object.keys(view.result.current.images)).toHaveLength(2)
    expect(view.result.current.images['surface-0']?.appearance.texture).toBe(firstTexture)
    expect(decoded).toHaveLength(2)
    expect(decoded.flatMap((bitmap) => bitmap.close.mock.calls)).toEqual([])
  })

  it('the images object is the same between renders when nothing changed', async () => {
    stubImageDecoding()
    const view = mountSurfaces(assign(reference))
    await settleTextureLoad()
    const readyImages = view.result.current.images

    view.rerender({ assignments: assign(reference) })
    await settleTextureLoad()

    expect(view.result.current.images).toBe(readyImages)
  })

  it('changing a surface rotation gives a new images object with the new rotation', async () => {
    stubImageDecoding()
    const view = mountSurfaces({ wall: { texture: reference, rotationDeg: 0 } })
    await settleTextureLoad()
    const before = view.result.current.images
    expect(before['wall']?.rotationDeg).toBe(0)

    view.rerender({ assignments: { wall: { texture: reference, rotationDeg: 90 } } })
    await settleTextureLoad()

    expect(view.result.current.images).not.toBe(before)
    expect(view.result.current.images['wall']?.rotationDeg).toBe(90)
  })

  it('a texture that fails leaves its surface out and reports failed', async () => {
    stubImageDecoding()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const failing: TextureSource = {
      ...source,
      resolve: async () => {
        throw new Error('network down')
      },
    }

    const view = mountSurfaces(assign(reference), failing)
    await settleTextureLoad()

    expect(view.result.current.images).toEqual({})
    expect(view.result.current.status).toBe('failed')
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('a texture that no source holds leaves its surface out', async () => {
    stubImageDecoding()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const empty: TextureSource = { ...source, resolve: async (asset) => missingAsset(asset) }

    const view = mountSurfaces(assign(reference), empty)
    await settleTextureLoad()

    expect(view.result.current.images).toEqual({})
    expect(view.result.current.status).toBe('failed')
  })

  it('with retire, unmount hands the free function over and closes no bitmap itself', async () => {
    const decoded = stubImageDecoding()
    const retired: Array<() => void> = []
    const view = mountSurfaces(assign(reference, otherReference), source, (free) => {
      retired.push(free)
    })
    await settleTextureLoad()

    view.unmount()

    expect(decoded).toHaveLength(2)
    expect(decoded.flatMap((bitmap) => bitmap.close.mock.calls)).toEqual([])
    expect(retired).toHaveLength(1)
    retired[0]?.()
    expect(decoded.map((bitmap) => bitmap.close.mock.calls.length)).toEqual([1, 1])
  })

  it('without retire, unmount frees every texture one time', async () => {
    const decoded = stubImageDecoding()
    const view = mountSurfaces(assign(reference, otherReference))
    await settleTextureLoad()

    view.unmount()

    expect(decoded).toHaveLength(2)
    expect(decoded.map((bitmap) => bitmap.close.mock.calls.length)).toEqual([1, 1])
  })

  it('no assignment reports none and requests nothing', async () => {
    stubImageDecoding()
    const resolve = vi.spyOn(source, 'resolve')
    const describeAsset = vi.spyOn(source, 'describe')

    const view = mountSurfaces({})
    await settleTextureLoad()

    expect(view.result.current.images).toEqual({})
    expect(view.result.current.status).toBe('none')
    expect(resolve).not.toHaveBeenCalled()
    expect(describeAsset).not.toHaveBeenCalled()
  })
})

describe('useSurfaceTextures without retire', () => {
  const closeCounts = (decoded: ReturnType<typeof stubImageDecoding>) =>
    decoded.map((bitmap) => bitmap.close.mock.calls.length)

  it('a texture that no assignment names any more is released at once', async () => {
    const decoded = stubImageDecoding()
    const view = mountSurfaces(assign(reference))
    await settleTextureLoad()

    view.rerender({ assignments: assign(otherReference) })
    await settleTextureLoad()

    expect(decoded).toHaveLength(2)
    expect(closeCounts(decoded)).toEqual([1, 0])
  })

  it('a texture that another surface still names stays open', async () => {
    const decoded = stubImageDecoding()
    const view = mountSurfaces(assign(reference, reference))
    await settleTextureLoad()

    view.rerender({ assignments: assign(reference, otherReference) })
    await settleTextureLoad()

    expect(decoded).toHaveLength(2)
    expect(closeCounts(decoded)).toEqual([0, 0])
  })

  it('a texture that a development override still names stays open', async () => {
    const decoded = stubImageDecoding()
    // The override's surface is the second key; the first is the painted surface that moves.
    const view = mountSurfaces(assign(reference, reference))
    await settleTextureLoad()

    view.rerender({ assignments: assign(otherReference, reference) })
    await settleTextureLoad()

    expect(decoded).toHaveLength(2)
    expect(closeCounts(decoded)).toEqual([0, 0])
  })
})
