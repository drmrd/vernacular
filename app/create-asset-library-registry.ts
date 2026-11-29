import {
  AssetRegistry,
  IndexedDbUserLibraryIndex,
  PackSource,
  UserSource,
  createFetchPackReader,
  type AssetCache,
  type ScopedAssetSource,
} from '../storage'

// The bundled starter pack versions, served as static files from the public directory.
const CURRENT_STARTER_PACK_URL = '/packs/vernacular-starter-1.1.1'
// Newest first.
const PREVIOUS_STARTER_PACK_URLS = [
  '/packs/vernacular-starter-1.1.0',
  '/packs/vernacular-starter-1.0.0',
]

/**
 * The starter pack sources: the newest version first, listed by the library, then the
 * previous versions, which are in the catalog but not in the library list, so they still
 * resolve old references.
 */
export function createStarterPackSources(fetchFn: typeof fetch): ScopedAssetSource[] {
  const current = new PackSource(createFetchPackReader(CURRENT_STARTER_PACK_URL, fetchFn))
  const previous = PREVIOUS_STARTER_PACK_URLS.map(
    (url): ScopedAssetSource => ({
      kind: 'pack',
      source: new PackSource(createFetchPackReader(url, fetchFn)),
      listed: false,
    }),
  )
  return [{ kind: 'pack', source: current }, ...previous]
}

/** The registry of the render harness: the starter packs only, with no user source. */
export function createHarnessAssetRegistry(fetchFn: typeof fetch): AssetRegistry {
  return new AssetRegistry(createStarterPackSources(fetchFn))
}

export interface AssetLibrary {
  registry: AssetRegistry
  userSource: UserSource
}

/**
 * Assembles the in-app asset library at boot: a user source backed by the project
 * content cache and an IndexedDB metadata index, plus the bundled starter packs read
 * over fetch. The library lists only the newest starter pack version; the older versions
 * stay in the catalog, unlisted, so references that name them still resolve. The user
 * source takes precedence over the packs, so a user's own import of an asset shadows a
 * pack asset with the same hash. The user source is returned alongside the registry so
 * the import action can store new GLBs into it.
 * Boot wiring over IndexedDB and fetch; exercised end-to-end, not in unit tests.
 */
export function createAssetLibrary(assets: AssetCache): AssetLibrary {
  const userSource = new UserSource(assets, new IndexedDbUserLibraryIndex())
  const registry = new AssetRegistry([
    { kind: 'user', source: userSource },
    ...createStarterPackSources(globalThis.fetch.bind(globalThis)),
  ])
  return { registry, userSource }
}
