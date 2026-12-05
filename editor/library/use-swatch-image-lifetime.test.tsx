import { describe, expect, it } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'

import type { AssetSource } from '../../session/testing'

import { useSwatchImage, type SwatchImageSource } from './use-swatch-image'
import {
  OTHER_TEXTURE_BYTES,
  OTHER_TEXTURE_HASH,
  PACK_SCOPE,
  TEXTURE_BYTES,
  TEXTURE_HASH,
  fakeRasterizer,
  pack,
  registryOf,
  stubObjectUrlsPerTest,
  textureReference,
  textureSource,
  wrapperFor,
} from './use-swatch-image-test-support'

describe('useSwatchImage object URL lifetime', () => {
  const currentUrls = stubObjectUrlsPerTest()

  it('revokes the object URL on unmount and when the source changes', async () => {
    const files = pack({ texture: TEXTURE_BYTES })
    const rasterize = fakeRasterizer()
    const { result, rerender, unmount } = renderHook(
      ({ source }: { source: SwatchImageSource }) => useSwatchImage(source, rasterize),
      {
        initialProps: { source: textureSource() },
        wrapper: wrapperFor(registryOf(files.source)),
      },
    )
    await waitFor(() => {
      expect(result.current.status).toBe('ready')
    })
    const firstUrl = currentUrls().created[0]

    rerender({ source: textureSource({ reference: textureReference(OTHER_TEXTURE_HASH) }) })
    await waitFor(() => {
      expect(currentUrls().created).toHaveLength(2)
    })
    expect(currentUrls().revoked).toContain(firstUrl)
    expect(currentUrls().revoked).not.toContain(currentUrls().created[1])

    unmount()

    expect(currentUrls().revoked).toContain(currentUrls().created[1])
  })

  it('a read that settles after unmount leaves no object URL', async () => {
    let finishRead: (bytes: Uint8Array) => void = () => undefined
    const slowRead = new Promise<Uint8Array>((resolve) => {
      finishRead = resolve
    })
    const source: AssetSource = { id: PACK_SCOPE, read: () => slowRead }
    const { unmount } = renderHook(() => useSwatchImage(textureSource(), fakeRasterizer()), {
      wrapper: wrapperFor(registryOf(source)),
    })

    unmount()
    await act(async () => {
      finishRead(TEXTURE_BYTES)
      await slowRead
    })

    const leaked = currentUrls().created.filter((url) => !currentUrls().revoked.includes(url))
    expect(leaked).toEqual([])
  })

  it('a read for the previous source that settles after the source changed shows the new source', async () => {
    let finishFirstRead: (bytes: Uint8Array) => void = () => undefined
    const firstRead = new Promise<Uint8Array>((resolve) => {
      finishFirstRead = resolve
    })
    const source: AssetSource = {
      id: PACK_SCOPE,
      read: (hash) => (hash === TEXTURE_HASH ? firstRead : Promise.resolve(OTHER_TEXTURE_BYTES)),
    }
    const rasterize = fakeRasterizer()
    const { result, rerender } = renderHook(
      ({ source: swatchSource }: { source: SwatchImageSource }) =>
        useSwatchImage(swatchSource, rasterize),
      {
        initialProps: { source: textureSource() },
        wrapper: wrapperFor(registryOf(source)),
      },
    )

    rerender({ source: textureSource({ reference: textureReference(OTHER_TEXTURE_HASH) }) })
    await waitFor(() => {
      expect(result.current.status).toBe('ready')
    })
    await act(async () => {
      finishFirstRead(TEXTURE_BYTES)
      await firstRead
    })

    expect(currentUrls().created).toHaveLength(1)
    expect(result.current).toEqual({
      status: 'ready',
      url: currentUrls().created[0],
      from: 'texture',
    })
  })
})

describe('useSwatchImage returning to loading', () => {
  const currentUrls = stubObjectUrlsPerTest()

  it('returns to loading and revokes the image when the source becomes null', async () => {
    const files = pack({ texture: TEXTURE_BYTES })
    const rasterize = fakeRasterizer()
    const { result, rerender } = renderHook(
      ({ source }: { source: SwatchImageSource | null }) => useSwatchImage(source, rasterize),
      {
        initialProps: { source: textureSource() as SwatchImageSource | null },
        wrapper: wrapperFor(registryOf(files.source)),
      },
    )
    await waitFor(() => {
      expect(result.current.status).toBe('ready')
    })
    const firstUrl = currentUrls().created[0]

    rerender({ source: null })

    expect(result.current).toEqual({ status: 'loading' })
    expect(currentUrls().revoked).toContain(firstUrl)
  })

  it('reports loading, not the previous image, while the next source is still being read', async () => {
    let finishSecondRead: (bytes: Uint8Array) => void = () => undefined
    const secondRead = new Promise<Uint8Array>((resolve) => {
      finishSecondRead = resolve
    })
    const source: AssetSource = {
      id: PACK_SCOPE,
      read: (hash) => (hash === TEXTURE_HASH ? Promise.resolve(TEXTURE_BYTES) : secondRead),
    }
    const rasterize = fakeRasterizer()
    const { result, rerender } = renderHook(
      ({ source: swatchSource }: { source: SwatchImageSource }) =>
        useSwatchImage(swatchSource, rasterize),
      {
        initialProps: { source: textureSource() },
        wrapper: wrapperFor(registryOf(source)),
      },
    )
    await waitFor(() => {
      expect(result.current.status).toBe('ready')
    })

    rerender({ source: textureSource({ reference: textureReference(OTHER_TEXTURE_HASH) }) })

    expect(result.current).toEqual({ status: 'loading' })
    await act(async () => {
      finishSecondRead(OTHER_TEXTURE_BYTES)
      await secondRead
    })
    await waitFor(() => {
      expect(result.current.status).toBe('ready')
    })
  })
})
