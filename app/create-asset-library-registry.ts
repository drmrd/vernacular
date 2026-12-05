import {
  AssetRegistry,
  IndexedDbUserLibraryIndex,
  PackSource,
  UserSource,
  createFetchPackReader,
  type AssetCache,
  type ScopedAssetSource,
} from '../storage'
import { extraPackUrl, requestedExtraPackNames } from './extra-dev-packs'
import { warnAboutUnloadableExtraPacks } from './extra-pack-check'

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

function folderName(packUrl: string): string {
  return packUrl.slice(packUrl.lastIndexOf('/') + 1)
}

/**
 * One listed pack source per name, read from `/packs/<name>` through the given fetch.
 * A name that is a bundled starter pack folder adds no source, since the starter pack
 * sources already cover it.
 */
export function createExtraPackSources(
  names: readonly string[],
  fetchFn: typeof fetch,
): ScopedAssetSource[] {
  const starterFolders = new Set(
    [CURRENT_STARTER_PACK_URL, ...PREVIOUS_STARTER_PACK_URLS].map(folderName),
  )
  return names
    .filter((name) => !starterFolders.has(name))
    .map(
      (name): ScopedAssetSource => ({
        kind: 'pack',
        source: new PackSource(createFetchPackReader(extraPackUrl(name), fetchFn)),
      }),
    )
}

/** The starter pack sources followed by the extra pack sources. */
export function createPackSources(
  fetchFn: typeof fetch,
  extraPackNames: readonly string[],
): ScopedAssetSource[] {
  return [...createStarterPackSources(fetchFn), ...createExtraPackSources(extraPackNames, fetchFn)]
}

/** The registry of the render harness: the starter packs only, with no user source. */
export function createHarnessAssetRegistry(fetchFn: typeof fetch): AssetRegistry {
  return new AssetRegistry(createStarterPackSources(fetchFn))
}

// Pack names the development check has already read, so the several library creations of
// one page load (one per hook, twice each under StrictMode) check each pack only once.
const checkedExtraPackNames = new Set<string>()

function takeUncheckedExtraPackNames(names: readonly string[]): string[] {
  const unchecked = names.filter((name) => !checkedExtraPackNames.has(name))
  unchecked.forEach((name) => checkedExtraPackNames.add(name))
  return unchecked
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
 * pack asset with the same hash. A development build also lists the extra packs it names
 * after the starter packs, so they rank last: user source, starter packs, extra packs.
 * The user source is returned alongside the registry so the import action can store new
 * GLBs into it.
 * Boot wiring over IndexedDB and fetch; exercised end-to-end, not in unit tests.
 */
export function createAssetLibrary(assets: AssetCache): AssetLibrary {
  const userSource = new UserSource(assets, new IndexedDbUserLibraryIndex())
  const fetchFn = globalThis.fetch.bind(globalThis)
  const extraPackNames = requestedExtraPackNames()
  void warnAboutUnloadableExtraPacks(takeUncheckedExtraPackNames(extraPackNames), fetchFn)
  const registry = new AssetRegistry([
    { kind: 'user', source: userSource },
    ...createPackSources(fetchFn, extraPackNames),
  ])
  return { registry, userSource }
}
