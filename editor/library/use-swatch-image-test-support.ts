import { createElement, type ReactNode } from 'react'
import { afterEach, beforeEach, vi } from 'vitest'
import { cleanup } from '@testing-library/react'

import type { AssetReference } from '../../core'
import type { AssetService } from '../../session'
import { AssetRegistry, type AssetSource } from '../../session/testing'
import { AssetRegistryProvider } from '../../bridge/react/asset-registry-context'

import type { SwatchImageSource, SwatchRasterizer } from './use-swatch-image'

export const PACK_SCOPE = 'pack:textures@1.0.0'
export const TEXTURE_HASH = 'grass'
export const OTHER_TEXTURE_HASH = 'brick'
export const TEXTURE_BYTES = Uint8Array.of(1, 1, 1)
export const OTHER_TEXTURE_BYTES = Uint8Array.of(1, 2, 2)
export const THUMBNAIL_BYTES = Uint8Array.of(2, 2, 2)
export const NOT_AN_IMAGE = Uint8Array.of(0, 0, 0)
export const THUMBNAIL_MEDIA_TYPE = 'image/webp'
export const TEXTURE_MEDIA_TYPE = 'image/png'

export function textureReference(contentHash: string = TEXTURE_HASH): AssetReference {
  return { scope: PACK_SCOPE, contentHash }
}

export function textureSource(overrides: Partial<SwatchImageSource> = {}): SwatchImageSource {
  return { reference: textureReference(), mediaType: TEXTURE_MEDIA_TYPE, ...overrides }
}

export function sourceWithThumbnail(): SwatchImageSource {
  return textureSource({ thumbnail: textureReference() })
}

export interface PackBytes {
  texture?: Uint8Array | undefined
  thumbnail?: Uint8Array | undefined
}

export interface Pack {
  source: AssetSource
  read: ReturnType<typeof vi.fn>
  readThumbnail: ReturnType<typeof vi.fn>
}

export function pack(bytes: PackBytes): Pack {
  const read = vi.fn((hash: string) =>
    Promise.resolve(hash === TEXTURE_HASH ? bytes.texture : OTHER_TEXTURE_BYTES),
  )
  const readThumbnail = vi.fn(() => Promise.resolve(bytes.thumbnail))
  return { source: { id: PACK_SCOPE, read, readThumbnail }, read, readThumbnail }
}

export function registryOf(source: AssetSource): AssetRegistry {
  return new AssetRegistry([{ kind: 'pack', source }])
}

export function wrapperFor(registry: AssetService): (props: { children: ReactNode }) => ReactNode {
  return function Wrapper({ children }) {
    return createElement(AssetRegistryProvider, { registry, children })
  }
}

/** Anything that starts with a zero byte is not an image. Otherwise the blob echoes the bytes. */
export const fakeRasterizer = (): ReturnType<typeof vi.fn<SwatchRasterizer>> =>
  vi.fn<SwatchRasterizer>((bytes, mediaType) =>
    bytes[0] === 0
      ? Promise.reject(new Error('not an image'))
      : Promise.resolve(new Blob([new Uint8Array(bytes)], { type: mediaType })),
  )

export interface ObjectUrls {
  created: string[]
  revoked: string[]
}

export function stubObjectUrls(): ObjectUrls {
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

export function stubObjectUrlsPerTest(): () => ObjectUrls {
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

const NO_TEXTURES = { textures: async () => [] }

/** A service whose thumbnail read rejects, for a source that does not honor the never-rejects reading. */
export function withRejectingThumbnail(registry: AssetRegistry): AssetService {
  return {
    resolve: (reference) => registry.resolve(reference),
    describe: (reference) => registry.describe(reference),
    list: () => registry.list(),
    catalog: () => registry.catalog(),
    ...NO_TEXTURES,
    thumbnail: () => Promise.reject(new Error('offline')),
  }
}
