import { describe, expect, it } from 'vitest'
import type { AssetReference } from '../../core'
import { AssetRegistry, type ScopedAssetSource } from './asset-registry'
import type { AssetSource } from './asset-source'

const HASH = 'thumb123'
const PACK_ID = 'pack:grass@1.0.0'
const PACK_THUMBNAIL = Uint8Array.of(1, 1, 1)
const USER_THUMBNAIL = Uint8Array.of(2, 2, 2)
const PROJECT_THUMBNAIL = Uint8Array.of(3, 3, 3)
const OTHER_PACK_THUMBNAIL = Uint8Array.of(4, 4, 4)
const PACK_REFERENCE: AssetReference = { scope: PACK_ID, contentHash: HASH }

function sourceWithThumbnail(id: string, bytes: Uint8Array | undefined): AssetSource {
  return {
    id,
    read: () => Promise.resolve(undefined),
    readThumbnail: () => Promise.resolve(bytes),
  }
}

function sourceWithoutThumbnailRead(id: string): AssetSource {
  return { id, read: () => Promise.resolve(undefined) }
}

function sourceWhoseThumbnailReadRejects(id: string): AssetSource {
  return {
    id,
    read: () => Promise.resolve(undefined),
    readThumbnail: () => Promise.reject(new Error('the thumbnail read failed')),
  }
}

function registryOf(...sources: ScopedAssetSource[]): AssetRegistry {
  return new AssetRegistry(sources)
}

describe('AssetRegistry thumbnail read', () => {
  it('reads a thumbnail from the source of the requested scope', async () => {
    const registry = registryOf(
      { kind: 'pack', source: sourceWithThumbnail('pack:grass@0.9.0', OTHER_PACK_THUMBNAIL) },
      { kind: 'pack', source: sourceWithThumbnail(PACK_ID, PACK_THUMBNAIL) },
    )

    const bytes = await registry.thumbnail(PACK_REFERENCE)

    expect(bytes).toEqual(PACK_THUMBNAIL)
  })

  it('asks the other sources in precedence order when the scoped source has none', async () => {
    const registry = registryOf(
      { kind: 'project', source: sourceWithThumbnail('project', PROJECT_THUMBNAIL) },
      { kind: 'pack', source: sourceWithThumbnail(PACK_ID, undefined) },
      { kind: 'user', source: sourceWithThumbnail('user', USER_THUMBNAIL) },
    )

    const bytes = await registry.thumbnail(PACK_REFERENCE)

    expect(bytes).toEqual(USER_THUMBNAIL)
  })

  it('skips a source that has no thumbnail read', async () => {
    const registry = registryOf(
      { kind: 'pack', source: sourceWithoutThumbnailRead(PACK_ID) },
      { kind: 'project', source: sourceWithThumbnail('project', PROJECT_THUMBNAIL) },
    )

    const bytes = await registry.thumbnail(PACK_REFERENCE)

    expect(bytes).toEqual(PROJECT_THUMBNAIL)
  })

  it('answers undefined when no source holds the thumbnail', async () => {
    const registry = registryOf(
      { kind: 'pack', source: sourceWithThumbnail(PACK_ID, undefined) },
      { kind: 'user', source: sourceWithoutThumbnailRead('user') },
    )

    const bytes = await registry.thumbnail(PACK_REFERENCE)

    expect(bytes).toBeUndefined()
  })

  it('answers undefined when a read rejects', async () => {
    const registry = registryOf({ kind: 'pack', source: sourceWhoseThumbnailReadRejects(PACK_ID) })

    const bytes = await registry.thumbnail(PACK_REFERENCE)

    expect(bytes).toBeUndefined()
  })

  it('asks the next source when a read rejects', async () => {
    const registry = registryOf(
      { kind: 'pack', source: sourceWhoseThumbnailReadRejects(PACK_ID) },
      { kind: 'user', source: sourceWithThumbnail('user', USER_THUMBNAIL) },
    )

    const bytes = await registry.thumbnail(PACK_REFERENCE)

    expect(bytes).toEqual(USER_THUMBNAIL)
  })
})
