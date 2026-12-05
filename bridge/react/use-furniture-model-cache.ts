import { useEffect, useMemo, useState } from 'react'

import type { SceneGraph } from '../../core'
import { parseFurnitureModel, releaseCachedObject } from '../../engine'
import type { AssetService } from '../../session'

import { useAssetRegistry } from './asset-registry-context'
import type { FurnitureModelLookup } from './floor-build'
import { createFurnitureModelCache, type FurnitureModelCache } from './furniture-model-cache'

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

/**
 * Loads each furniture instance's real model behind a content-hash cache and hands the
 * reconciler a lookup so a settled load swaps that piece's massing box for its mesh. The
 * cache resolves bytes through the asset registry, parses them in the engine, requests the
 * active floor's models, marks them live for bounded eviction, and bumps a version on each
 * settle so the memoized reconcile reruns and swaps only the now-ready piece.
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
  const [cache, setCache] = useState<FurnitureModelCache<LoadedModel> | undefined>(undefined)
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const next = createRegistryModelCache(registry)
    const unsubscribe = next.onChange(() => setVersion((value) => value + 1))
    setCache(next)
    return () => {
      unsubscribe()
      next.dispose()
      setCache(undefined)
    }
  }, [registry])
  useEffect(() => {
    if (cache === undefined) return
    cache.markLiveHashes(graph.furniture.map((item) => item.assetRef.contentHash))
    for (const item of graph.furniture) cache.request(item.assetRef)
  }, [cache, graph])
  return useMemo(() => ({ lookup: { get: (hash) => cache?.get(hash) }, version }), [cache, version])
}
