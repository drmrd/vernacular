import type { LibraryItem } from '../storage'

/** Test support: the stand-in for `./create-asset-library-registry` that the tests of the pages share. */

/**
 * The module that replaces `./create-asset-library-registry`: a library whose pack lists what `list`
 * returns and whose user library is empty. Use it as the factory of `vi.mock`, which hoists above the
 * imports, so that the state that `list` reads comes from `vi.hoisted`:
 *
 * `vi.mock('./create-asset-library-registry', async () =>
 *   (await import('./asset-library-test-support')).assetLibraryModule(() => library.items))`
 */
export async function assetLibraryModule(list: () => Promise<LibraryItem[]>) {
  const { AssetRegistry, InMemoryAssetCache, UserSource } = await import('../storage')
  const userIndex = { list: () => Promise.resolve([]), add: () => Promise.resolve() }
  const packSource = { id: 'pack', read: () => Promise.resolve(undefined), list }
  return {
    createAssetLibrary: () => ({
      registry: new AssetRegistry([{ kind: 'pack', source: packSource }]),
      userSource: new UserSource(new InMemoryAssetCache(), userIndex),
    }),
  }
}
