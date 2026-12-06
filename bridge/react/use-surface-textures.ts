import { useEffect, useReducer, useRef, useState } from 'react'
import { formatAssetReference, parseAssetReference, type AssetReference } from '../../core'
import { decodeImageTexture, disposeImageTexture, type SurfaceImages } from '../../engine'
import {
  distinctTextureKey,
  readySurfaceImages,
  sameSurfaceImages,
  surfaceTextureStatus,
  texturesOfKey,
  type SurfaceImageAssignments,
  type SurfaceTextureStatus,
} from './surface-images'
import { createTextureCache, LOADING, type TextureCache, type TextureSource } from './texture-cache'
import type { RetireTexture } from './use-ground-texture'

export interface SurfaceTextures {
  /** A new object only when the ready set changes. */
  images: SurfaceImages
  status: SurfaceTextureStatus
}

interface SourceCache {
  readonly source: TextureSource
  readonly cache: TextureCache
}

const NO_IMAGES: SurfaceImages = {}

/**
 * One texture cache lives per `source`, so a changed assignment set decodes only the references
 * that are new. A texture that no assignment names any more is released through `retire`, so it
 * stays open until the scene that replaces it is attached (ADR-0238, issue #1272). Cleanup
 * frees through the `retire` of the last committed render, so a source change frees the old
 * cache through the `retire` that drew it (the ref is written in a passive effect, after the
 * cleanups; do not move it earlier). A new `retire` alone never rebuilds the cache.
 */
function useSourceCache(source: TextureSource, retire?: RetireTexture): SourceCache | undefined {
  const latestRetire = useRef(retire)
  useEffect(() => {
    latestRetire.current = retire
  })
  const [sourceCache, setSourceCache] = useState<SourceCache | undefined>(undefined)
  useEffect(() => {
    const cache = createTextureCache({
      source,
      decode: decodeImageTexture,
      dispose: disposeImageTexture,
    })
    setSourceCache({ source, cache })
    return () => {
      const retireNow = latestRetire.current
      if (retireNow) retireNow(() => cache.dispose())
      else cache.dispose()
      setSourceCache(undefined)
    }
  }, [source])
  return sourceCache
}

/**
 * Requests every texture the assignments name and, when an assignment set stops naming one,
 * retires its release so the old texture stays open until the scene that replaces it is
 * attached (ADR-0238). A texture named again before the release runs is kept.
 */
function useRequestedReferences(
  sourceCache: SourceCache | undefined,
  assignments: SurfaceImageAssignments,
  retire?: RetireTexture,
) {
  const [, rerender] = useReducer((count: number) => count + 1, 0)
  const textureKey = distinctTextureKey(assignments)
  const requested = useRef<{ cache: TextureCache; formatted: Set<string> } | undefined>(undefined)
  useEffect(() => {
    if (!sourceCache) return
    const { cache } = sourceCache
    const wanted = texturesOfKey(textureKey)
    const formatted = new Set(wanted.map(formatAssetReference))
    const previous =
      requested.current?.cache === cache ? requested.current.formatted : new Set<string>()
    requested.current = { cache, formatted }
    for (const reference of [...previous]
      .filter((key) => !formatted.has(key))
      .map(parseAssetReference)) {
      const release = () => {
        if (!requested.current?.formatted.has(formatAssetReference(reference))) {
          cache.release(reference)
        }
      }
      if (retire) retire(release)
      else release()
    }
    let cancelled = false
    for (const texture of wanted) {
      void cache.request(texture).then(() => {
        if (!cancelled) rerender()
      })
    }
    return () => {
      cancelled = true
    }
  }, [sourceCache, textureKey, retire])
}

export function useSurfaceTextures(
  assignments: SurfaceImageAssignments,
  source: TextureSource,
  retire?: RetireTexture,
): SurfaceTextures {
  const sourceCache = useSourceCache(source, retire)
  useRequestedReferences(
    sourceCache?.source === source ? sourceCache : undefined,
    assignments,
    retire,
  )
  const [shownImages, setShownImages] = useState<SurfaceImages>(NO_IMAGES)
  const stateOf = (reference: AssetReference) =>
    sourceCache?.source === source ? sourceCache.cache.get(reference) : LOADING
  const readyImages = readySurfaceImages(assignments, stateOf)
  const images = sameSurfaceImages(shownImages, readyImages) ? shownImages : readyImages
  if (images !== shownImages) setShownImages(images)
  return { images, status: surfaceTextureStatus(assignments, stateOf) }
}
