import { useEffect, useMemo, useState } from 'react'

import type { SceneGraph } from '../../core'
import { parseFurnitureModel, releaseCachedObject } from '../../engine'
import type { AssetService } from '../../session'

import { useAssetRegistry } from './asset-registry-context'
import type { FurnitureModelLookup } from '../../engine'
import { createFurnitureModelCache, type FurnitureModelCache } from './furniture-model-cache'
import { useUserAssetSource } from './user-asset-source-context'

// The parsed-model type the furniture cache holds, derived from the engine loader so the
// bridge names no Three.js type (engine is the only Three.js importer, ADR-0001).
type LoadedModel = Awaited<ReturnType<typeof parseFurnitureModel>>

function createRegistryModelCache(registry: AssetService): FurnitureModelCache<LoadedModel> {
  return createFurnitureModelCache<LoadedModel>({
    resolve: async (ref) => {
      const result = await registry.resolve(ref)
      return result.outcome === 'resolved' ? result.bytes : undefined
    },
    parse: parseFurnitureModel,
    dispose: releaseCachedObject,
  })
}

/** The cache of one effect run, with the id of every piece the view has shown since it was made. */
interface ViewModels {
  cache: FurnitureModelCache<LoadedModel>
  shownPieces: Set<string>
}

/**
 * Asks for the models of the shown pieces. A piece shown for the first time asks again for a model
 * that failed. The graph holds only the floors in view, so a piece that left it can come back; it
 * stays a known piece, and a floor switch asks for nothing again.
 */
function requestModels({ cache, shownPieces }: ViewModels, graph: SceneGraph): void {
  cache.markLiveHashes(graph.furniture.map((item) => item.assetRef.contentHash))
  for (const { id, assetRef } of graph.furniture) {
    const failed = cache.get(assetRef.contentHash)?.status === 'failed'
    if (failed && !shownPieces.has(id)) cache.retry(assetRef.contentHash)
    shownPieces.add(id)
    cache.request(assetRef)
  }
}

/** Asks again for a failed model when its file joins the library or the browser is online again. */
function useModelRetries(cache: FurnitureModelCache<LoadedModel> | undefined): void {
  const library = useUserAssetSource()
  useEffect(() => {
    if (cache === undefined) return
    return library?.onAdded((contentHash) => cache.retry(contentHash))
  }, [cache, library])
  useEffect(() => {
    if (cache === undefined) return
    const retryFailed = () => cache.retryFailed()
    window.addEventListener('online', retryFailed)
    return () => window.removeEventListener('online', retryFailed)
  }, [cache])
}

/**
 * Loads each furniture instance's real model behind a content-hash cache and hands the
 * reconciler a lookup so a settled load swaps that piece's massing box for its mesh. The
 * cache resolves bytes through the asset registry, parses them in the engine, requests the
 * active floor's models, marks them live for bounded eviction, and bumps a version on each
 * settle so the memoized reconcile reruns and swaps only the now-ready piece. A model that failed
 * is asked for again only when its file joins the user's library, a new piece needs it, or the
 * browser is online again (ADR-0322).
 *
 * The cache lives inside one effect run keyed on the registry, so StrictMode's re-run builds
 * a fresh cache instead of requesting from the disposed one (ADR-0238). Until that effect
 * runs the lookup is empty and every piece draws its massing box. The registry must keep its
 * identity across renders: a new registry on each render rebuilds the cache and renders
 * again without end.
 */
export function useFurnitureModelCache(graph: SceneGraph): {
  lookup: FurnitureModelLookup
  version: number
} {
  const registry = useAssetRegistry()
  const [models, setModels] = useState<ViewModels | undefined>(undefined)
  const cache = models?.cache
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const next = createRegistryModelCache(registry)
    const unsubscribe = next.onChange(() => setVersion((value) => value + 1))
    setModels({ cache: next, shownPieces: new Set() })
    return () => {
      unsubscribe()
      next.dispose()
      setModels(undefined)
    }
  }, [registry])
  useEffect(() => {
    if (models !== undefined) requestModels(models, graph)
  }, [models, graph])
  useModelRetries(cache)
  return useMemo(() => ({ lookup: { get: (hash) => cache?.get(hash) }, version }), [cache, version])
}
