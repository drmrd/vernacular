import type { LibraryItem } from '../storage'

/** Test support: the stand-in for `./create-asset-library-registry` that the tests of the pages share. */

/**
 * The module that replaces `./create-asset-library-registry`: a library whose pack lists what `list`
 * returns and whose user library is empty. An optional unlisted source, such as an older starter
 * pack, holds what `unlisted` returns: the registry's `catalog` includes it and its `list` does not.
 * Use it as the factory of `vi.mock`, which hoists above the imports, so that the state that `list`
 * reads comes from `vi.hoisted`:
 *
 * `vi.mock('./create-asset-library-registry', async () =>
 *   (await import('./asset-library-test-support')).assetLibraryModule(() => library.items))`
 */
export async function assetLibraryModule(
  list: () => Promise<LibraryItem[]>,
  unlisted: () => Promise<LibraryItem[]> = () => Promise.resolve([]),
) {
  const { AssetRegistry, InMemoryAssetCache, UserSource } = await import('../storage')
  const userIndex = { list: () => Promise.resolve([]), add: () => Promise.resolve() }
  const packSource = { id: 'pack', read: () => Promise.resolve(undefined), list }
  const olderSource = { id: 'older', read: () => Promise.resolve(undefined), list: unlisted }
  return {
    createAssetLibrary: () => ({
      registry: new AssetRegistry([
        { kind: 'pack', source: packSource },
        { kind: 'bundled', source: olderSource, listed: false },
      ]),
      userSource: new UserSource(new InMemoryAssetCache(), userIndex),
    }),
  }
}
