import type { CodecOptions } from '../core'
import {
  createDefaultProjectStorage,
  createFallbackProjectStorage,
  createOpfsProjectStorage,
  findOriginPrivateRoot,
  isStorageDegraded,
  probeStorageCapabilities,
  selectProjectStoreBackend,
  type ProjectIndex,
  type ProjectStorage,
} from '../storage'

/**
 * Probe storage capabilities once and construct the durable {store, assets} pair
 * the app should boot against: the OPFS store paired with a directory-backed
 * asset cache when its root opens within a few attempts, otherwise the IndexedDB default paired
 * with a cache over the same database. The file-system-folder and zip-bundle backends need a
 * user gesture, so they are not constructed at default boot; an unexpected backend
 * value falls back to the default. The selection decision
 * lives in the pure `selectProjectStoreBackend`; this seam only constructs the
 * chosen pair (ADR-0042). A host with neither OPFS nor IndexedDB has nothing durable to
 * construct, so the lookup rejects. When the root does not open, `index` helps to tell whether the
 * file system may hold projects that this start cannot reach (ADR-0318). The store hands `options`
 * to the codec on every write.
 */
export async function resolveProjectStorage(
  index: ProjectIndex,
  options?: CodecOptions,
): Promise<ProjectStorage> {
  const capabilities = await probeStorageCapabilities()
  if (isStorageDegraded(capabilities)) {
    throw new Error('This browser offers neither the origin private file system nor IndexedDB.')
  }
  if (selectProjectStoreBackend(capabilities) === 'opfs') {
    const root = await findOriginPrivateRoot()
    return root === undefined
      ? createFallbackProjectStorage(index, options)
      : createOpfsProjectStorage(root, options)
  }
  return createDefaultProjectStorage(options)
}
