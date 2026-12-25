import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { InMemoryAssetCache } from '../in-memory-asset-cache'
import { AssetRegistry } from './asset-registry'
import type { AssetSource, LibraryItem, TextureItem } from './asset-source'
import { CacheAssetSource } from './cache-asset-source'
import { createFetchPackReader } from './fetch-pack-reader'
import { PackSource } from './pack-source'

const WORKING_SCOPE = 'pack:meadow-textures@1.0.0'

const chair: LibraryItem = {
  reference: { scope: WORKING_SCOPE, contentHash: 'a'.repeat(64) },
  name: 'Mid-century chair',
  kind: 'furniture',
  categories: ['seating'],
  eras: ['mid-century'],
  footprint: { width: 500, depth: 520 },
  height: 800,
}

const grass: TextureItem = {
  reference: { scope: WORKING_SCOPE, contentHash: 'b'.repeat(64) },
  name: 'Mown grass',
  categories: ['ground'],
  tileSize: { width: 1000, height: 1000 },
  eras: ['mid-century'],
  license: 'CC0-1.0',
  attribution: 'Vernacular project',
  mediaType: 'image/png',
}

const workingPack: AssetSource = {
  id: WORKING_SCOPE,
  read: async () => undefined,
  list: async () => [chair],
  textures: async () => [grass],
}

const UNREACHABLE_ID = 'pack:offline-textures@1.0.0'

const unreachablePack: AssetSource = {
  id: UNREACHABLE_ID,
  read: async () => undefined,
  list: () => {
    throw new Error('manifest fetch failed')
  },
  textures: () => Promise.reject(new Error('manifest fetch failed')),
}

function registryWithAnUnreachablePack(): AssetRegistry {
  return new AssetRegistry([
    { kind: 'pack', source: unreachablePack },
    { kind: 'pack', source: workingPack },
  ])
}

const OFFLINE_PACK_URL = 'https://assets.example.test/packs/offline-textures'
const FETCH_FAILURE = new TypeError('Failed to fetch')

// Built as production builds a pack: a reader over a base URL. The pack has not
// loaded a manifest, so it does not yet know its own pack id.
function offlinePackSource(): PackSource {
  return new PackSource(
    createFetchPackReader(OFFLINE_PACK_URL, () => Promise.reject(FETCH_FAILURE)),
  )
}

function registryWithAnOfflinePackSource(): AssetRegistry {
  return new AssetRegistry([
    { kind: 'pack', source: offlinePackSource() },
    { kind: 'pack', source: workingPack },
  ])
}

const MODEL_HASH = 'c'.repeat(64)
const MODEL = Uint8Array.of(4, 5, 6)
const UNINSTALLED_MODEL = { scope: 'pack:garden-models@2.0.0', contentHash: MODEL_HASH } as const

function registryWithAnOfflinePackAndAProject(project: AssetSource): AssetRegistry {
  return new AssetRegistry([
    { kind: 'pack', source: offlinePackSource() },
    { kind: 'project', source: project },
  ])
}

async function projectHolding(contentHash: string): Promise<AssetSource> {
  const cache = new InMemoryAssetCache()
  await cache.put(contentHash, MODEL)
  return new CacheAssetSource('project', cache)
}

function warningsNaming(warn: { mock: { calls: unknown[][] } }, sourceId: string): unknown[][] {
  return warn.mock.calls.filter((args) =>
    args.some((arg) => typeof arg === 'string' && arg.includes(sourceId)),
  )
}

describe('AssetRegistry with a source that fails to list', () => {
  let warn: MockInstance<typeof console.warn>

  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('lists the textures of the other packs when one pack fails to load', async () => {
    expect(await registryWithAnUnreachablePack().textures()).toEqual([grass])
  })

  it('lists the models of the other packs when one pack fails to load', async () => {
    expect(await registryWithAnUnreachablePack().list()).toEqual([chair])
  })

  it('rejects the catalog when one pack fails to load, so no pack asset counts as missing', async () => {
    await expect(registryWithAnUnreachablePack().catalog()).rejects.toThrow('manifest fetch failed')
  })

  it('warns, naming the failed pack, when listing models skips it', async () => {
    await registryWithAnUnreachablePack().list()

    expect(warningsNaming(warn, UNREACHABLE_ID)).toHaveLength(1)
  })

  it('warns, naming the failed pack, when listing textures skips it', async () => {
    await registryWithAnUnreachablePack().textures()

    expect(warningsNaming(warn, UNREACHABLE_ID)).toHaveLength(1)
  })

  it('names a source with no location by its id alone', async () => {
    await registryWithAnUnreachablePack().list()

    expect(warningsNaming(warn, UNREACHABLE_ID)[0]?.[0]).toBe(
      `Asset source ${UNREACHABLE_ID} could not be listed and is skipped.`,
    )
  })

  it('names a pack source that never loaded by its location and passes the error when listing models', async () => {
    await registryWithAnOfflinePackSource().list()

    expect(warningsNaming(warn, OFFLINE_PACK_URL)).toEqual([
      expect.arrayContaining([FETCH_FAILURE]),
    ])
  })

  it('names a pack source that never loaded by its location and passes the error when listing textures', async () => {
    await registryWithAnOfflinePackSource().textures()

    expect(warningsNaming(warn, OFFLINE_PACK_URL)).toEqual([
      expect.arrayContaining([FETCH_FAILURE]),
    ])
  })
})

describe('AssetRegistry with a source that fails to read', () => {
  it('resolves a pack reference with the bytes of the project when a pack fails to load', async () => {
    const registry = registryWithAnOfflinePackAndAProject(await projectHolding(MODEL_HASH))

    const resolution = await registry.resolve(UNINSTALLED_MODEL)

    expect(resolution).toEqual({ outcome: 'resolved', bytes: MODEL, resolvedScope: 'project' })
  })

  it('rejects when no source has the bytes and one read failed, so nothing counts as missing', async () => {
    const registry = registryWithAnOfflinePackAndAProject(await projectHolding('d'.repeat(64)))

    await expect(registry.resolve(UNINSTALLED_MODEL)).rejects.toBe(FETCH_FAILURE)
  })

  it('rejects with the error of the first failed read when several reads fail', async () => {
    const registry = registryWithAnOfflinePackAndAProject({
      id: 'project',
      read: () => Promise.reject(new Error('folder read failed')),
    })

    await expect(registry.resolve(UNINSTALLED_MODEL)).rejects.toBe(FETCH_FAILURE)
  })
})
