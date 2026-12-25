import type { AssetCache } from '../asset-cache'
import { isContentHash } from '../zip/archive-layout'

type CopyOutcome = 'held' | 'notSupplied' | 'notStored'

/**
 * Whether the pool holds the asset afterward, and if it does not, whether the file failed to supply
 * it or the pool failed to take it. A value that is no content hash is never sent to the
 * pool, since a path segment such as `..` or an empty name makes a directory pool throw. The pool
 * gets a copy of the bytes: a supplied asset may be a view into the whole imported file, and a pool
 * that keeps the view would keep that file alive.
 */
async function copyOne(
  pool: AssetCache,
  supplied: ReadonlyMap<string, Uint8Array>,
  hash: string,
): Promise<CopyOutcome> {
  if (!isContentHash(hash)) {
    return 'notSupplied'
  }
  const bytes = supplied.get(hash)
  try {
    if (await pool.has(hash)) {
      return 'held'
    }
    if (bytes === undefined) {
      return 'notSupplied'
    }
    await pool.put(hash, bytes.slice())
    return 'held'
  } catch (error) {
    console.warn('An imported asset could not be stored.', hash, error)
    return bytes === undefined ? 'notSupplied' : 'notStored'
  }
}

/**
 * Copies into the pool each needed asset that the pool lacks and the file supplied, one after the
 * other, and gives the needed hashes that the pool still lacks, each list in the order of `needed`:
 * `notStored` for those that the file supplied and the pool did not take, `notSupplied` for the
 * rest. An asset that the document does not need is never written, and an entry of the pool is never
 * replaced. The promise never rejects.
 */
export async function copyImportedAssets(
  pool: AssetCache,
  supplied: ReadonlyMap<string, Uint8Array>,
  needed: readonly unknown[],
): Promise<{ notSupplied: string[]; notStored: string[] }> {
  const lacking: { notSupplied: string[]; notStored: string[] } = {
    notSupplied: [],
    notStored: [],
  }
  for (const hash of needed) {
    if (typeof hash !== 'string') {
      continue
    }
    const outcome = await copyOne(pool, supplied, hash)
    if (outcome !== 'held') {
      lacking[outcome].push(hash)
    }
  }
  return lacking
}
