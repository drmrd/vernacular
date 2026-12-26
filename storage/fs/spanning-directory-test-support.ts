/**
 * Test support: two directories in memory with files in them, one that can be made to fail its
 * listings, and one that refuses writes, for the tests of the port that spans two stores.
 */

import { DISK_FULL_MESSAGE, PassThroughDirectory } from '../documents/document-store-test-kit'
import { InMemoryDirectory } from './in-memory-directory'
import { spanDirectories } from './spanning-directory'

/** Each file as its path, followed by its bytes. */
export type Files = ReadonlyArray<readonly [path: string, ...content: number[]]>

export function bytes(...values: number[]): Uint8Array {
  return Uint8Array.from(values)
}

export async function holding(files: Files, now?: () => Date): Promise<InMemoryDirectory> {
  const directory = new InMemoryDirectory(now === undefined ? {} : { now })
  for (const [path, ...content] of files) {
    await directory.writeFile(path, Uint8Array.from(content))
  }
  return directory
}

/** The primary and the other store with these files, and the port over both. */
export async function twoStores(primaryFiles: Files, otherFiles: Files) {
  const primary = await holding(primaryFiles)
  const other = await holding(otherFiles)
  return { primary, other, span: await spanDirectories(primary, other) }
}

/** The names directly under `prefix`, sorted, as the order of a listing is not fixed. */
export async function namesUnder(
  directory: { list(prefix: string): Promise<string[]> },
  prefix = '',
): Promise<string[]> {
  return (await directory.list(prefix)).sort()
}

export const LISTING_FAILURE = 'the store did not answer'

/** Passes every call through, and rejects each listing from the call of `stopListing` on. */
export class ListingFailsDirectory extends PassThroughDirectory {
  private listingFails = false

  stopListing(): void {
    this.listingFails = true
  }

  override list(prefix: string): Promise<string[]> {
    if (this.listingFails) return Promise.reject(new Error(LISTING_FAILURE))
    return super.list(prefix)
  }
}

/** Passes every call through, and refuses each write, as a full storage does. */
export class WriteRefusingDirectory extends PassThroughDirectory {
  override writeFile(): Promise<void> {
    return Promise.reject(new Error(DISK_FULL_MESSAGE))
  }
}
