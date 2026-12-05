import { describe, expect, it } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'

import type { AssetSource } from '../../session/testing'

import { useSwatchImage } from './use-swatch-image'
import {
  PACK_SCOPE,
  NOT_AN_IMAGE,
  TEXTURE_BYTES,
  TEXTURE_MEDIA_TYPE,
  THUMBNAIL_BYTES,
  THUMBNAIL_MEDIA_TYPE,
  fakeRasterizer,
  pack,
  registryOf,
  sourceWithThumbnail,
  stubObjectUrlsPerTest,
  textureSource,
  withRejectingThumbnail,
  wrapperFor,
} from './use-swatch-image-test-support'

describe('useSwatchImage choosing a source', () => {
  const currentUrls = stubObjectUrlsPerTest()

  it('shows the thumbnail when the item declares one and it rasterizes', async () => {
    const files = pack({ texture: TEXTURE_BYTES, thumbnail: THUMBNAIL_BYTES })
    const rasterize = fakeRasterizer()

    const { result } = renderHook(() => useSwatchImage(sourceWithThumbnail(), rasterize), {
      wrapper: wrapperFor(registryOf(files.source)),
    })

    await waitFor(() => {
      expect(result.current).toEqual({
        status: 'ready',
        url: currentUrls().created[0],
        from: 'thumbnail',
      })
    })
    expect(rasterize).toHaveBeenCalledWith(THUMBNAIL_BYTES, THUMBNAIL_MEDIA_TYPE)
  })

  it('never reads the texture bytes when the thumbnail is good', async () => {
    const files = pack({ texture: TEXTURE_BYTES, thumbnail: THUMBNAIL_BYTES })

    const { result } = renderHook(() => useSwatchImage(sourceWithThumbnail(), fakeRasterizer()), {
      wrapper: wrapperFor(registryOf(files.source)),
    })

    await waitFor(() => {
      expect(result.current.status).toBe('ready')
    })
    expect(files.read).not.toHaveBeenCalled()
  })

  it('uses the texture bytes when the item declares no thumbnail, and asks for no thumbnail', async () => {
    const files = pack({ texture: TEXTURE_BYTES, thumbnail: THUMBNAIL_BYTES })

    const { result } = renderHook(() => useSwatchImage(textureSource(), fakeRasterizer()), {
      wrapper: wrapperFor(registryOf(files.source)),
    })

    await waitFor(() => {
      expect(result.current).toEqual({
        status: 'ready',
        url: currentUrls().created[0],
        from: 'texture',
      })
    })
    expect(files.readThumbnail).not.toHaveBeenCalled()
  })

  it('reports none when the texture bytes do not rasterize', async () => {
    const files = pack({ texture: NOT_AN_IMAGE })

    const { result } = renderHook(() => useSwatchImage(textureSource(), fakeRasterizer()), {
      wrapper: wrapperFor(registryOf(files.source)),
    })

    await waitFor(() => {
      expect(result.current).toEqual({ status: 'none' })
    })
    expect(currentUrls().created).toEqual([])
  })

  it('reports none when no source holds the texture', async () => {
    const files = pack({ texture: undefined })

    const { result } = renderHook(() => useSwatchImage(textureSource(), fakeRasterizer()), {
      wrapper: wrapperFor(registryOf(files.source)),
    })

    await waitFor(() => {
      expect(result.current).toEqual({ status: 'none' })
    })
  })

  it('reports none when the texture read rejects', async () => {
    const source: AssetSource = { id: PACK_SCOPE, read: () => Promise.reject(new Error('offline')) }

    const { result } = renderHook(() => useSwatchImage(textureSource(), fakeRasterizer()), {
      wrapper: wrapperFor(registryOf(source)),
    })

    await waitFor(() => {
      expect(result.current).toEqual({ status: 'none' })
    })
    expect(currentUrls().created).toEqual([])
  })

  it('reads nothing for a null source', async () => {
    const files = pack({ texture: TEXTURE_BYTES, thumbnail: THUMBNAIL_BYTES })
    const rasterize = fakeRasterizer()

    const { result } = renderHook(() => useSwatchImage(null, rasterize), {
      wrapper: wrapperFor(registryOf(files.source)),
    })
    await act(async () => {
      await Promise.resolve()
    })

    expect(result.current).toEqual({ status: 'loading' })
    expect(files.read).not.toHaveBeenCalled()
    expect(files.readThumbnail).not.toHaveBeenCalled()
    expect(rasterize).not.toHaveBeenCalled()
  })
})

describe('useSwatchImage falling back to the texture', () => {
  const currentUrls = stubObjectUrlsPerTest()

  it('falls back to the texture bytes when the thumbnail bytes are not an image', async () => {
    const files = pack({ texture: TEXTURE_BYTES, thumbnail: NOT_AN_IMAGE })
    const rasterize = fakeRasterizer()

    const { result } = renderHook(() => useSwatchImage(sourceWithThumbnail(), rasterize), {
      wrapper: wrapperFor(registryOf(files.source)),
    })

    await waitFor(() => {
      expect(result.current).toEqual({
        status: 'ready',
        url: currentUrls().created[0],
        from: 'texture',
      })
    })
    expect(rasterize).toHaveBeenLastCalledWith(TEXTURE_BYTES, TEXTURE_MEDIA_TYPE)
  })

  it('falls back to the texture bytes when the thumbnail read gives nothing', async () => {
    const files = pack({ texture: TEXTURE_BYTES, thumbnail: undefined })

    const { result } = renderHook(() => useSwatchImage(sourceWithThumbnail(), fakeRasterizer()), {
      wrapper: wrapperFor(registryOf(files.source)),
    })

    await waitFor(() => {
      expect(result.current).toEqual({
        status: 'ready',
        url: currentUrls().created[0],
        from: 'texture',
      })
    })
  })

  it('falls back to the texture bytes when the thumbnail read rejects', async () => {
    const files = pack({ texture: TEXTURE_BYTES, thumbnail: THUMBNAIL_BYTES })

    const { result } = renderHook(() => useSwatchImage(sourceWithThumbnail(), fakeRasterizer()), {
      wrapper: wrapperFor(withRejectingThumbnail(registryOf(files.source))),
    })

    await waitFor(() => {
      expect(result.current).toEqual({
        status: 'ready',
        url: currentUrls().created[0],
        from: 'texture',
      })
    })
  })
})
