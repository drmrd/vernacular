import type { LibraryItem } from '../storage'

/**
 * Every content hash of the catalog items and of their thumbnails, or undefined when the catalog
 * rejects. A delete passes the catalog, which fails closed on an unreadable source and includes
 * unlisted sources, so no asset that a library source holds is removed. A failed read is never an
 * empty set, so it cannot pass for a library that holds nothing.
 */
export async function libraryHashesOf(
  catalog: () => Promise<readonly LibraryItem[]>,
): Promise<ReadonlySet<string> | undefined> {
  try {
    const hashes = new Set<string>()
    for (const { reference, thumbnail } of await catalog()) {
      hashes.add(reference.contentHash)
      if (thumbnail !== undefined) {
        hashes.add(thumbnail.contentHash)
      }
    }
    return hashes
  } catch {
    return undefined
  }
}
