import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'

import type { AssetReference } from '../../core'
import { AssetRegistry, type AssetSource } from '../../session/testing'
import { AssetRegistryProvider } from '../../bridge/react/asset-registry-context'

import { useSwatchImage, type SwatchImageSource, type SwatchRasterizer } from './use-swatch-image'

const PACK_SCOPE = 'pack:textures@1.0.0'
const TEXTURE_HASH = 'grass'
const OTHER_TEXTURE_HASH = 'brick'
const TEXTURE_BYTES = Uint8Array.of(1, 1, 1)
const OTHER_TEXTURE_BYTES = Uint8Array.of(1, 2, 2)
const THUMBNAIL_BYTES = Uint8Array.of(2, 2, 2)
const NOT_AN_IMAGE = Uint8Array.of(0, 0, 0)
const THUMBNAIL_MEDIA_TYPE = 'image/webp'
const TEXTURE_MEDIA_TYPE = 'image/png'

function textureReference(contentHash: string = TEXTURE_HASH): AssetReference {
  return { scope: PACK_SCOPE, contentHash }
}

function textureSource(overrides: Partial<SwatchImageSource> = {}): SwatchImageSource {
  return { reference: textureReference(), mediaType: TEXTURE_MEDIA_TYPE, ...overrides }
}

function sourceWithThumbnail(): SwatchImageSource {
  return textureSource({ thumbnail: textureReference() })
}

interface PackBytes {
  texture?: Uint8Array | undefined
  thumbnail?: Uint8Array | undefined
}

interface Pack {
  source: AssetSource
  read: ReturnType<typeof vi.fn>
  readThumbnail: ReturnType<typeof vi.fn>
}

function pack(bytes: PackBytes): Pack {
  const read = vi.fn((hash: string) =>
    Promise.resolve(hash === TEXTURE_HASH ? bytes.texture : OTHER_TEXTURE_BYTES),
  )
  const readThumbnail = vi.fn(() => Promise.resolve(bytes.thumbnail))
  return { source: { id: PACK_SCOPE, read, readThumbnail }, read, readThumbnail }
}

function registryOf(source: AssetSource): AssetRegistry {
  return new AssetRegistry([{ kind: 'pack', source }])
}

function wrapperFor(registry: AssetRegistry): (props: { children: ReactNode }) => ReactNode {
  return function Wrapper({ children }) {
    return <AssetRegistryProvider registry={registry}>{children}</AssetRegistryProvider>
  }
}

/** Anything that starts with a zero byte is not an image. Otherwise the blob echoes the bytes. */
const fakeRasterizer = (): ReturnType<typeof vi.fn<SwatchRasterizer>> =>
  vi.fn<SwatchRasterizer>((bytes, mediaType) =>
    bytes[0] === 0
      ? Promise.reject(new Error('not an image'))
      : Promise.resolve(new Blob([new Uint8Array(bytes)], { type: mediaType })),
  )

interface ObjectUrls {
  created: string[]
  revoked: string[]
}

function stubObjectUrls(): ObjectUrls {
  const urls: ObjectUrls = { created: [], revoked: [] }
  URL.createObjectURL = vi.fn(() => {
    const url = `blob:swatch-${urls.created.length + 1}`
    urls.created.push(url)
    return url
  })
  URL.revokeObjectURL = vi.fn((url: string) => {
    urls.revoked.push(url)
  })
  return urls
}

function stubObjectUrlsPerTest(): () => ObjectUrls {
  const originalCreate = URL.createObjectURL
  const originalRevoke = URL.revokeObjectURL
  let urls: ObjectUrls = { created: [], revoked: [] }
  beforeEach(() => {
    urls = stubObjectUrls()
  })
  afterEach(() => {
    cleanup()
    URL.createObjectURL = originalCreate
    URL.revokeObjectURL = originalRevoke
  })
  return () => urls
}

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
