// @vitest-environment node
// Pure storage logic over a pool in memory; node runs it as the archive tests run.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AssetCache } from '../asset-cache'
import { ASSET_DIRECTORY_PREFIX, DirectoryAssetCache } from '../directory-asset-cache'
import { InMemoryDirectory } from '../fs/in-memory-directory'
import { copyImportedAssets } from './copy-imported-assets'

const MODEL = 'a'.repeat(64)
const IMAGE = 'b'.repeat(64)
const STRAY = 'c'.repeat(64)
const ABSENT = 'd'.repeat(64)
const MODEL_BYTES = Uint8Array.of(1, 2, 3)
const IMAGE_BYTES = Uint8Array.of(4, 5, 6, 7)
const STRAY_BYTES = Uint8Array.of(8)
/** A value that a hand-edited document can hold for a hash: an array with one text of 64 hexadecimal characters. */
const ARRAY_HASH = JSON.parse(JSON.stringify([ABSENT])) as unknown
const NOT_CONTENT_HASHES = ['../../outside', '', 'A'.repeat(64), `${MODEL}/x`]
/** The result of a copy after which the pool holds every needed asset. */
const ALL_HELD = { notSupplied: [], notStored: [] }

/** Which calls of the pool reject, by method and content hash. */
interface PoolFaults {
  readonly has?: readonly string[]
  readonly put?: readonly string[]
}

/** A pool over a map that records each call as `<method>:<hash>` and keeps what `put` received, as it was given. */
interface RecordingPool extends AssetCache {
  readonly calls: string[]
  readonly entries: Map<string, Uint8Array>
}

function recordingPool(faults: PoolFaults = {}): RecordingPool {
  const calls: string[] = []
  const entries = new Map<string, Uint8Array>()
  const call = (method: keyof PoolFaults | 'get', contentHash: string) => {
    calls.push(`${method}:${contentHash}`)
    if (method !== 'get' && faults[method]?.includes(contentHash)) {
      throw new Error(`the pool cannot ${method} ${contentHash}`)
    }
  }
  return {
    calls,
    entries,
    has: async (contentHash) => {
      call('has', contentHash)
      return entries.has(contentHash)
    },
    get: async (contentHash) => {
      call('get', contentHash)
      return entries.get(contentHash)
    },
    put: async (contentHash, bytes) => {
      call('put', contentHash)
      entries.set(contentHash, bytes)
    },
  }
}

function puts(pool: RecordingPool): string[] {
  return pool.calls.filter((call) => call.startsWith('put:'))
}

/** The value of each call of the pool, whatever the method. */
function hashesAsked(pool: RecordingPool): string[] {
  return pool.calls.map((call) => call.slice(call.indexOf(':') + 1))
}

const supplied = (...assets: (readonly [string, Uint8Array])[]) => new Map(assets)

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
})

describe('copyImportedAssets', () => {
  it('puts each needed asset that is supplied, with the same bytes', async () => {
    const pool = recordingPool()
    const assets = supplied([MODEL, MODEL_BYTES], [IMAGE, IMAGE_BYTES])

    expect(await copyImportedAssets(pool, assets, [MODEL, IMAGE])).toEqual(ALL_HELD)

    expect(puts(pool)).toEqual([`put:${MODEL}`, `put:${IMAGE}`])
    expect(pool.entries).toEqual(
      new Map([
        [MODEL, MODEL_BYTES],
        [IMAGE, IMAGE_BYTES],
      ]),
    )
  })

  it('hands the pool a copy of the bytes, not a view into the buffer of the supplied asset', async () => {
    const buffer = new Uint8Array(64)
    const view = buffer.subarray(8, 8 + MODEL_BYTES.length)
    view.set(MODEL_BYTES)
    const pool = recordingPool()

    await copyImportedAssets(pool, supplied([MODEL, view]), [MODEL])

    const received = pool.entries.get(MODEL)
    expect(received).toEqual(MODEL_BYTES)
    expect(received?.buffer).not.toBe(view.buffer)
    expect(received?.buffer.byteLength).toBe(MODEL_BYTES.length)
  })

  it('does not write an asset that is not needed', async () => {
    const pool = recordingPool()
    const assets = supplied([MODEL, MODEL_BYTES], [STRAY, STRAY_BYTES])

    await copyImportedAssets(pool, assets, [MODEL])

    expect(puts(pool)).toEqual([`put:${MODEL}`])
    expect(pool.entries.has(STRAY)).toBe(false)
  })

  it('does not write an asset the pool has, and its bytes stay', async () => {
    const pool = recordingPool()
    pool.entries.set(MODEL, STRAY_BYTES)

    expect(await copyImportedAssets(pool, supplied([MODEL, MODEL_BYTES]), [MODEL])).toEqual(
      ALL_HELD,
    )

    expect(puts(pool)).toEqual([])
    expect(pool.entries.get(MODEL)).toEqual(STRAY_BYTES)
  })

  it('writes a needed asset again when the pool holds an empty file for it', async () => {
    const directory = new InMemoryDirectory()
    await directory.writeFile(`${ASSET_DIRECTORY_PREFIX}/${MODEL}`, new Uint8Array(0))
    const pool = new DirectoryAssetCache(directory)

    expect(await copyImportedAssets(pool, supplied([MODEL, MODEL_BYTES]), [MODEL])).toEqual(
      ALL_HELD,
    )

    expect(await pool.get(MODEL)).toEqual(MODEL_BYTES)
  })

  it('names a needed hash that is neither supplied nor in the pool', async () => {
    const pool = recordingPool()

    const missing = await copyImportedAssets(pool, supplied([MODEL, MODEL_BYTES]), [MODEL, ABSENT])

    expect(missing).toEqual({ notSupplied: [ABSENT], notStored: [] })
    expect(puts(pool)).toEqual([`put:${MODEL}`])
  })

  it('does not name a needed hash that the pool had', async () => {
    const pool = recordingPool()
    pool.entries.set(IMAGE, IMAGE_BYTES)

    expect(await copyImportedAssets(pool, supplied(), [IMAGE])).toEqual(ALL_HELD)
  })
})

describe('copyImportedAssets when the pool fails or a value is no content hash', () => {
  it('a put that rejects names that supplied hash as not stored, and the copy goes on', async () => {
    const pool = recordingPool({ put: [MODEL] })
    const assets = supplied([MODEL, MODEL_BYTES], [IMAGE, IMAGE_BYTES])

    const result = await copyImportedAssets(pool, assets, [MODEL, IMAGE])

    expect(result).toEqual({ notSupplied: [], notStored: [MODEL] })

    expect(pool.entries.get(IMAGE)).toEqual(IMAGE_BYTES)
    expect(console.warn).toHaveBeenCalled()
  })

  it('a has that rejects names that supplied hash as not stored, and the copy goes on', async () => {
    const pool = recordingPool({ has: [MODEL] })
    const assets = supplied([MODEL, MODEL_BYTES], [IMAGE, IMAGE_BYTES])

    const result = await copyImportedAssets(pool, assets, [MODEL, IMAGE])

    expect(result).toEqual({ notSupplied: [], notStored: [MODEL] })

    expect(pool.entries.get(IMAGE)).toEqual(IMAGE_BYTES)
    expect(console.warn).toHaveBeenCalled()
  })

  it('a value that is not a content hash is named, and the pool is not asked about it', async () => {
    const pool = recordingPool()
    const assets = supplied(...NOT_CONTENT_HASHES.map((value) => [value, MODEL_BYTES] as const))

    const missing = await copyImportedAssets(pool, assets, [...NOT_CONTENT_HASHES, ABSENT])

    expect(missing).toEqual({ notSupplied: [...NOT_CONTENT_HASHES, ABSENT], notStored: [] })
    expect(new Set(hashesAsked(pool))).toEqual(new Set([ABSENT]))
  })

  it('a has that rejects names a hash that the file did not supply as not supplied', async () => {
    const pool = recordingPool({ has: [ABSENT] })

    const result = await copyImportedAssets(pool, supplied(), [ABSENT])

    expect(result).toEqual({ notSupplied: [ABSENT], notStored: [] })
  })

  it('each list keeps the order of needed', async () => {
    const pool = recordingPool({ put: [MODEL, IMAGE] })
    const assets = supplied([MODEL, MODEL_BYTES], [IMAGE, IMAGE_BYTES])
    const needed = [ABSENT, MODEL, NOT_CONTENT_HASHES[0]!, IMAGE]

    const missing = await copyImportedAssets(pool, assets, needed)

    expect(missing).toEqual({
      notSupplied: [ABSENT, NOT_CONTENT_HASHES[0]],
      notStored: [MODEL, IMAGE],
    })
  })
})

describe('copyImportedAssets when a needed value is not text', () => {
  it('the pool is not asked about it, and no entry is written for it', async () => {
    const pool = recordingPool()
    const needed = [ARRAY_HASH, MODEL]

    await copyImportedAssets(pool, supplied([MODEL, MODEL_BYTES]), needed)

    expect(hashesAsked(pool).every((asked) => asked === MODEL)).toBe(true)
    expect(pool.entries).toEqual(new Map([[MODEL, MODEL_BYTES]]))
  })

  it('it is not named as missing, and a text hash next to it still is', async () => {
    const pool = recordingPool()
    const needed = [ABSENT, ARRAY_HASH]

    const result = await copyImportedAssets(pool, supplied(), needed)

    expect(result).toEqual({ notSupplied: [ABSENT], notStored: [] })
  })
})
