import { useEffect, useReducer, useRef, useState } from 'react'
import { formatAssetReference, parseAssetReference, type AssetReference } from '../../core'
import { decodeImageTexture, disposeImageTexture, type SurfaceImages } from '../../engine'
import {
  readySurfaceImages,
  sameSurfaceImages,
  surfaceTextureStatus,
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
  const [held, setHeld] = useState<SourceCache | undefined>(undefined)
  useEffect(() => {
    const retireNow = retireOnCleanup.current
    const cache = createTextureCache({
      source,
      decode: decodeImageTexture,
      dispose: disposeImageTexture,
    })
    setHeld({ source, cache })
    return () => {
      if (retireNow) retireNow(() => cache.dispose())
      else cache.dispose()
      setHeld(undefined)
    }
  }, [source])
  return held
}

function useRequestedReferences(
  held: SourceCache | undefined,
  assignments: SurfaceImageAssignments,
) {
  const [, settled] = useReducer((count: number) => count + 1, 0)
  const referenceKeys = [
    ...new Set(Object.values(assignments).map(({ texture }) => formatAssetReference(texture))),
  ].join('\n')
  useEffect(() => {
    if (!held) return
    let cancelled = false
    for (const key of referenceKeys === '' ? [] : referenceKeys.split('\n')) {
      void held.cache.request(parseAssetReference(key)).then(() => {
        if (!cancelled) settled()
      })
    }
    return () => {
      cancelled = true
    }
  }, [held, referenceKeys])
}

export function useSurfaceTextures(
  assignments: SurfaceImageAssignments,
  source: TextureSource,
  retire?: RetireTexture,
): SurfaceTextures {
  const held = useSourceCache(source, retire)
  useRequestedReferences(held, assignments)
  const [shownImages, setShownImages] = useState<SurfaceImages>(NO_IMAGES)
  const stateOf = (reference: AssetReference) =>
    held?.source === source ? held.cache.get(reference) : LOADING
  const readyImages = readySurfaceImages(assignments, stateOf)
  const images = sameSurfaceImages(shownImages, readyImages) ? shownImages : readyImages
  if (images !== shownImages) setShownImages(images)
  return { images, status: surfaceTextureStatus(assignments, stateOf) }
}
