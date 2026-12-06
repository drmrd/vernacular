import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { AssetRegistry } from './asset-registry'
import type { AssetSource, LibraryItem, TextureItem } from './asset-source'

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
})
