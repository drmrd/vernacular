import { describe, expect, it } from 'vitest'
import { ASSET_DIRECTORY_PREFIX, DirectoryAssetCache } from './directory-asset-cache'
import { InMemoryDirectory } from './fs/in-memory-directory'

const HASH = 'abc123'
const BYTES = Uint8Array.of(1, 2, 3, 4)

/** A cache over a directory where an interrupted copy left the file of `HASH` empty. */
async function cacheOverEmptyFile(): Promise<DirectoryAssetCache> {
  const directory = new InMemoryDirectory()
  await directory.writeFile(`${ASSET_DIRECTORY_PREFIX}/${HASH}`, new Uint8Array(0))
  return new DirectoryAssetCache(directory)
}

describe('DirectoryAssetCache', () => {
  it('writes put bytes into the directory under the asset prefix', async () => {
    const directory = new InMemoryDirectory()
    const cache = new DirectoryAssetCache(directory)
    await cache.put(HASH, BYTES)
    expect(await directory.readFile(`${ASSET_DIRECTORY_PREFIX}/${HASH}`)).toEqual(BYTES)
  })

  it('gets back the bytes that were put byte-for-byte', async () => {
    const cache = new DirectoryAssetCache(new InMemoryDirectory())
    await cache.put(HASH, BYTES)
    expect(await cache.get(HASH)).toEqual(BYTES)
  })

  it('reports presence only after a put', async () => {
    const cache = new DirectoryAssetCache(new InMemoryDirectory())
    expect(await cache.has(HASH)).toBe(false)
    await cache.put(HASH, BYTES)
    expect(await cache.has(HASH)).toBe(true)
  })

  it('returns undefined when getting a hash that was never put', async () => {
    const cache = new DirectoryAssetCache(new InMemoryDirectory())
    expect(await cache.get(HASH)).toBeUndefined()
  })

  it('reports an asset whose file is empty as not present', async () => {
    const cache = await cacheOverEmptyFile()
    expect(await cache.has(HASH)).toBe(false)
  })

  it('returns undefined when getting an asset whose file is empty', async () => {
    const cache = await cacheOverEmptyFile()
    expect(await cache.get(HASH)).toBeUndefined()
  })
})
