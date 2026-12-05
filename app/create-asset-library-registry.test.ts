import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { GROUND_GRASS_REFERENCE, type AssetReference } from '../core'
import { describe, expect, it, vi } from 'vitest'
import { AssetRegistry } from '../storage'
import {
  createExtraPackSources,
  createHarnessAssetRegistry,
  createPackSources,
  createStarterPackSources,
} from './create-asset-library-registry'
import {
  SAMPLE_MODEL_BYTES,
  SAMPLE_MODEL_DIMENSIONS,
  SAMPLE_MODEL_HASH,
  SAMPLE_PACK_FOLDER,
  SAMPLE_PACK_SCOPE,
  SAMPLE_TEXTURE_HASH,
  SAMPLE_TEXTURE_TILE_SIZE,
  SAMPLE_THUMBNAIL_BYTES,
  serveSampleExtraPack,
} from './extra-pack-test-support'
import { loadPackSupplies } from './pack-supplies'
import { PUBLIC_DIRECTORY, servePublicFiles } from './serve-public-files-test-support'

const CURRENT_PACK_URL = '/packs/vernacular-starter-1.1.1'
const CURRENT_PACK_SCOPE = 'pack:vernacular-starter@1.1.1'
const BROKEN_PACK_FOLDER = 'broken-pack-1.0.0'
const HTTP_OK = 200
const GRASS_TILE_SIZE_MM = 2000
const PREVIOUS_PACK_SCOPE = 'pack:vernacular-starter@1.0.0'
const PREVIOUS_PACK_DIRECTORY = 'packs/vernacular-starter-1.0.0'
const PREVIOUS_CHAIR_HASH = '8a8a0cafbecb2446278c8b61e275c1ac78373a7ccd59ddd5ac7684bf1388341e'
const PREVIOUS_CHAIR_REFERENCE: AssetReference = {
  scope: PREVIOUS_PACK_SCOPE,
  contentHash: PREVIOUS_CHAIR_HASH,
}
const RELEASED_PACK_SCOPE = 'pack:vernacular-starter@1.1.0'
const RELEASED_CHAIR_REFERENCE: AssetReference = {
  scope: RELEASED_PACK_SCOPE,
  contentHash: 'a85d7326ae9ea5891e0d21444ab54a11173f10d3e67dced1d3bda7e03cdd0c72',
}

interface ManifestAsset {
  contentHash: string
  kind: string
}

function currentModelHashes(): string[] {
  const manifest = JSON.parse(
    readFileSync(join(PUBLIC_DIRECTORY, CURRENT_PACK_URL, 'manifest.json'), 'utf8'),
  ) as { assets: ManifestAsset[] }
  return manifest.assets
    .filter((asset) => asset.kind !== 'texture')
    .map((asset) => asset.contentHash)
}

describe('the application starter pack sources', () => {
  it("the application's library reads starter pack 1.1.1", async () => {
    const fetchSpy = servePublicFiles()
    const registry = new AssetRegistry(createStarterPackSources(fetchSpy))

    const items = await registry.list()

    expect(fetchSpy).toHaveBeenCalledWith(`${CURRENT_PACK_URL}/manifest.json`)
    expect(items.map((item) => item.reference)).toEqual(
      currentModelHashes().map((contentHash) => ({ scope: CURRENT_PACK_SCOPE, contentHash })),
    )
    expect(items.map((item) => item.reference.contentHash)).not.toContain(PREVIOUS_CHAIR_HASH)
  })

  it('a reference to the chair of starter pack 1.0.0 still resolves', async () => {
    const registry = new AssetRegistry(createStarterPackSources(servePublicFiles()))
    const expectedBytes = new Uint8Array(
      readFileSync(
        join(PUBLIC_DIRECTORY, PREVIOUS_PACK_DIRECTORY, 'assets', `${PREVIOUS_CHAIR_HASH}.glb`),
      ),
    )

    const resolution = await registry.resolve(PREVIOUS_CHAIR_REFERENCE)

    expect(resolution).toMatchObject({
      outcome: 'resolved',
      resolvedScope: PREVIOUS_PACK_SCOPE,
      bytes: expectedBytes,
    })
  })

  it('a reference to the chair of starter pack 1.1.0 still resolves', async () => {
    const registry = new AssetRegistry(createStarterPackSources(servePublicFiles()))

    const resolution = await registry.resolve(RELEASED_CHAIR_REFERENCE)

    expect(resolution).toMatchObject({ outcome: 'resolved' })
  })

  it('the catalog includes the chair of starter pack 1.1.0', async () => {
    const registry = new AssetRegistry(createStarterPackSources(servePublicFiles()))

    const items = await registry.catalog()

    expect(items.map((item) => item.reference)).toContainEqual(RELEASED_CHAIR_REFERENCE)
  })

  it('the catalog includes the chair of starter pack 1.0.0', async () => {
    const registry = new AssetRegistry(createStarterPackSources(servePublicFiles()))

    const items = await registry.catalog()

    expect(items.map((item) => item.reference)).toContainEqual(PREVIOUS_CHAIR_REFERENCE)
  })

  it('describes the chair of starter pack 1.0.0', async () => {
    const registry = new AssetRegistry(createStarterPackSources(servePublicFiles()))

    const description = await registry.describe(PREVIOUS_CHAIR_REFERENCE)

    expect(description).toEqual({
      kind: 'model',
      mediaType: 'model/gltf-binary',
      dimensions: { width: 500, depth: 520, height: 800 },
    })
  })

  it('supplies the chair of starter pack 1.0.0 to the missing-asset check', async () => {
    const registry = new AssetRegistry(createStarterPackSources(servePublicFiles()))

    const supplies = await loadPackSupplies(registry)

    expect(supplies?.(PREVIOUS_CHAIR_REFERENCE)).toBe(true)
  })
})

describe('the scene harness registry', () => {
  it('resolves and describes the ground grass', async () => {
    const fetchSpy = servePublicFiles()
    const registry = createHarnessAssetRegistry(fetchSpy)

    const resolution = await registry.resolve(GROUND_GRASS_REFERENCE)
    const description = await registry.describe(GROUND_GRASS_REFERENCE)

    expect(resolution).toMatchObject({ outcome: 'resolved', resolvedScope: CURRENT_PACK_SCOPE })
    expect(fetchSpy).toHaveBeenCalledWith(
      `${CURRENT_PACK_URL}/assets/${GROUND_GRASS_REFERENCE.contentHash}.png`,
    )
    expect(description).toMatchObject({
      kind: 'texture',
      tileSize: { width: GRASS_TILE_SIZE_MM, height: GRASS_TILE_SIZE_MM },
    })
  })
})

describe('the extra pack sources', () => {
  const SAMPLE_MODEL_REFERENCE: AssetReference = {
    scope: SAMPLE_PACK_SCOPE,
    contentHash: SAMPLE_MODEL_HASH,
  }
  const SAMPLE_TEXTURE_REFERENCE: AssetReference = {
    scope: SAMPLE_PACK_SCOPE,
    contentHash: SAMPLE_TEXTURE_HASH,
  }

  function sampleRegistry(): AssetRegistry {
    return new AssetRegistry(
      createPackSources(serveSampleExtraPack(SAMPLE_PACK_FOLDER), [SAMPLE_PACK_FOLDER]),
    )
  }

  it('lists the models of an extra pack after the starter pack models', async () => {
    const starterItems = await new AssetRegistry(
      createStarterPackSources(servePublicFiles()),
    ).list()

    const items = await sampleRegistry().list()

    expect(items.map((item) => item.reference)).toEqual([
      ...starterItems.map((item) => item.reference),
      SAMPLE_MODEL_REFERENCE,
    ])
  })

  it('resolves an extra pack model by reference', async () => {
    const resolution = await sampleRegistry().resolve(SAMPLE_MODEL_REFERENCE)

    expect(resolution).toMatchObject({
      outcome: 'resolved',
      resolvedScope: SAMPLE_PACK_SCOPE,
      bytes: SAMPLE_MODEL_BYTES,
    })
  })

  it('describes an extra pack model at its manifest size', async () => {
    const description = await sampleRegistry().describe(SAMPLE_MODEL_REFERENCE)

    expect(description).toMatchObject({ kind: 'model', dimensions: SAMPLE_MODEL_DIMENSIONS })
  })

  it('describes an extra pack texture with its tile size', async () => {
    const description = await sampleRegistry().describe(SAMPLE_TEXTURE_REFERENCE)

    expect(description).toMatchObject({ kind: 'texture', tileSize: SAMPLE_TEXTURE_TILE_SIZE })
  })

  it('leaves an extra pack texture out of the model list', async () => {
    const items = await sampleRegistry().list()

    expect(items.map((item) => item.reference.contentHash)).not.toContain(SAMPLE_TEXTURE_HASH)
  })

  it('reads the thumbnail of an extra pack model', async () => {
    const [extra] = createExtraPackSources(
      [SAMPLE_PACK_FOLDER],
      serveSampleExtraPack(SAMPLE_PACK_FOLDER),
    )

    const thumbnail = await extra?.source.readThumbnail?.(SAMPLE_MODEL_HASH)

    expect(thumbnail).toEqual(SAMPLE_THUMBNAIL_BYTES)
  })

  function describeSources(sources: ReturnType<typeof createPackSources>) {
    return sources.map(({ kind, listed }) => ({ kind, listed }))
  }

  it('with no extra names gives exactly the starter pack sources', () => {
    const fetchSpy = servePublicFiles()

    const sources = createPackSources(fetchSpy, [])

    expect(describeSources(sources)).toEqual(describeSources(createStarterPackSources(fetchSpy)))
  })

  it('adds no source for a name that is a bundled starter pack folder', () => {
    const names = [
      'vernacular-starter-1.1.1',
      'vernacular-starter-1.1.0',
      'vernacular-starter-1.0.0',
    ]

    const sources = createExtraPackSources(names, servePublicFiles())

    expect(sources).toEqual([])
  })

  it('answers a shared content hash from the starter pack first', async () => {
    const fetchSpy = serveSampleExtraPack(SAMPLE_PACK_FOLDER, { repeatsHash: PREVIOUS_CHAIR_HASH })
    const registry = new AssetRegistry(createPackSources(fetchSpy, [SAMPLE_PACK_FOLDER]))

    const resolution = await registry.resolve({
      scope: SAMPLE_PACK_SCOPE,
      contentHash: PREVIOUS_CHAIR_HASH,
    })
    const catalog = await registry.catalog()

    expect(catalog.map((item) => item.reference)).toContainEqual({
      scope: SAMPLE_PACK_SCOPE,
      contentHash: PREVIOUS_CHAIR_HASH,
    })
    expect(resolution).toMatchObject({ outcome: 'resolved', resolvedScope: PREVIOUS_PACK_SCOPE })
  })

  it.each([
    ['an HTML page answered with status 200', '<!doctype html><title>Vernacular</title>'],
    ['a malformed JSON body', '{'],
  ])(
    'still lists the starter and the good extra pack items when another extra pack answers %s',
    async (_description, body) => {
      const sample = serveSampleExtraPack(SAMPLE_PACK_FOLDER)
      const publicFiles = servePublicFiles()
      const fetchFn = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.includes(BROKEN_PACK_FOLDER)) return new Response(body, { status: HTTP_OK })
        return url.includes(SAMPLE_PACK_FOLDER) ? sample(url) : publicFiles(input)
      })
      const registry = new AssetRegistry(
        createPackSources(fetchFn, [BROKEN_PACK_FOLDER, SAMPLE_PACK_FOLDER]),
      )

      const scopes = (await registry.list()).map((item) => item.reference.scope)

      expect(scopes).toContain(CURRENT_PACK_SCOPE)
      expect(scopes).toContain(SAMPLE_PACK_SCOPE)
    },
  )
})
