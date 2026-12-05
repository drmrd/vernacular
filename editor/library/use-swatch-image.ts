import { useEffect, useRef, useState } from 'react'

import type { AssetReference, TextureMediaType } from '../../core'
import type { AssetService } from '../../session'
import { useAssetRegistry } from '../../bridge/react/asset-registry-context'
import { rasterizeSwatch } from './rasterize-swatch'

export interface SwatchImageSource {
  reference: AssetReference
  mediaType: TextureMediaType
  thumbnail?: AssetReference
}

export type SwatchImage =
  | { status: 'loading' }
  | { status: 'ready'; url: string; from: 'thumbnail' | 'texture' }
  | { status: 'none' }

export type SwatchRasterizer = (bytes: Uint8Array<ArrayBuffer>, mediaType: string) => Promise<Blob>

const THUMBNAIL_MEDIA_TYPE = 'image/webp'

async function rasterizeOrNothing(
  rasterize: SwatchRasterizer,
  bytes: Uint8Array | undefined,
  mediaType: string,
): Promise<Blob | undefined> {
  if (!bytes) return undefined
  try {
    return await rasterize(new Uint8Array(bytes), mediaType)
  } catch {
    return undefined
  }
}

async function thumbnailSwatch(
  registry: AssetService,
  source: SwatchImageSource,
  rasterize: SwatchRasterizer,
): Promise<Blob | undefined> {
  if (!source.thumbnail) return undefined
  const bytes = await registry.thumbnail(source.thumbnail)
  return rasterizeOrNothing(rasterize, bytes, THUMBNAIL_MEDIA_TYPE)
}

async function textureSwatch(
  registry: AssetService,
  source: SwatchImageSource,
  rasterize: SwatchRasterizer,
): Promise<Blob | undefined> {
  const resolution = await registry.resolve(source.reference).catch(() => undefined)
  if (resolution?.outcome !== 'resolved') return undefined
  return rasterizeOrNothing(rasterize, resolution.bytes, source.mediaType)
}

async function deriveSwatch(
  registry: AssetService,
  source: SwatchImageSource,
  rasterize: SwatchRasterizer,
): Promise<{ blob: Blob; from: 'thumbnail' | 'texture' } | undefined> {
  const thumbnail = await thumbnailSwatch(registry, source, rasterize)
  if (thumbnail) return { blob: thumbnail, from: 'thumbnail' }
  const texture = await textureSwatch(registry, source, rasterize)
  return texture ? { blob: texture, from: 'texture' } : undefined
}

function sourceFrom(
  reference: AssetReference,
  mediaType: TextureMediaType,
  thumbnail: AssetReference | undefined,
): SwatchImageSource {
  return thumbnail ? { reference, mediaType, thumbnail } : { reference, mediaType }
}

export function useSwatchImage(
  source: SwatchImageSource | null,
  rasterize: SwatchRasterizer = rasterizeSwatch,
): SwatchImage {
  const registry = useAssetRegistry()
  const rasterizeRef = useRef(rasterize)
  const [image, setImage] = useState<SwatchImage>({ status: 'loading' })
  const scope = source?.reference.scope
  const contentHash = source?.reference.contentHash
  const mediaType = source?.mediaType
  const thumbnailScope = source?.thumbnail?.scope
  const thumbnailHash = source?.thumbnail?.contentHash

  useEffect(() => {
    rasterizeRef.current = rasterize
  })

  useEffect(() => {
    setImage({ status: 'loading' })
    if (scope === undefined || contentHash === undefined || mediaType === undefined) return
    const thumbnail =
      thumbnailScope !== undefined && thumbnailHash !== undefined
        ? { scope: thumbnailScope, contentHash: thumbnailHash }
        : undefined
    const current = sourceFrom({ scope, contentHash }, mediaType, thumbnail)
    let cancelled = false
    let objectUrl: string | undefined
    void deriveSwatch(registry, current, rasterizeRef.current).then((derived) => {
      if (cancelled) return
      if (!derived) return setImage({ status: 'none' })
      objectUrl = URL.createObjectURL(derived.blob)
      setImage({ status: 'ready', url: objectUrl, from: derived.from })
    })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [registry, scope, contentHash, mediaType, thumbnailScope, thumbnailHash])

  return image
}
