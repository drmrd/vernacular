import { useEffect, useReducer, useRef, useState } from 'react'
import type { AssetReference } from '../../core'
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
 * that are new and never drops a texture that is already drawn. A texture that no assignment
 * names any more stays cached until unmount (ADR-0250). `retire` is read once, at the first
 * render, so that a caller passing a new function each render does not rebuild the cache.
 */
function useSourceCache(source: TextureSource, retire?: RetireTexture): SourceCache | undefined {
  const retireOnCleanup = useRef(retire)
  const [sourceCache, setSourceCache] = useState<SourceCache | undefined>(undefined)
  useEffect(() => {
    const retireNow = retireOnCleanup.current
    const cache = createTextureCache({
      source,
      decode: decodeImageTexture,
      dispose: disposeImageTexture,
    })
    setSourceCache({ source, cache })
    return () => {
      if (retireNow) retireNow(() => cache.dispose())
      else cache.dispose()
      setSourceCache(undefined)
    }
  }, [source])
  return sourceCache
}

function useRequestedReferences(
  sourceCache: SourceCache | undefined,
  assignments: SurfaceImageAssignments,
) {
  const [, rerender] = useReducer((count: number) => count + 1, 0)
  const textureKey = distinctTextureKey(assignments)
  useEffect(() => {
    if (!sourceCache) return
    let cancelled = false
    for (const texture of texturesOfKey(textureKey)) {
      void sourceCache.cache.request(texture).then(() => {
        if (!cancelled) rerender()
      })
    }
    return () => {
      cancelled = true
    }
  }, [sourceCache, textureKey])
}

export function useSurfaceTextures(
  assignments: SurfaceImageAssignments,
  source: TextureSource,
  retire?: RetireTexture,
): SurfaceTextures {
  const sourceCache = useSourceCache(source, retire)
  useRequestedReferences(sourceCache, assignments)
  const [shownImages, setShownImages] = useState<SurfaceImages>(NO_IMAGES)
  const stateOf = (reference: AssetReference) =>
    sourceCache?.source === source ? sourceCache.cache.get(reference) : LOADING
  const readyImages = readySurfaceImages(assignments, stateOf)
  const images = sameSurfaceImages(shownImages, readyImages) ? shownImages : readyImages
  if (images !== shownImages) setShownImages(images)
  return { images, status: surfaceTextureStatus(assignments, stateOf) }
}
