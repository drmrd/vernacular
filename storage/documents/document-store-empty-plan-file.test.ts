import { describe, expect, it } from 'vitest'
import { CURRENT_SCHEMA_REVISION, decodeDocument } from '../../core'
import type { Project } from '../../core'
import { currentBytes, soundProject } from '../../tests/storage/conformance/conformance-documents'
import {
  DOCUMENT_PATH,
  NOT_JSON,
  PassThroughDirectory,
  backupsOf,
  readProject,
  rootHolding,
  storeOver,
  treeOf,
} from './document-store-test-kit'

const NO_BYTES = new Uint8Array()
const ROLLING_SNAPSHOT = 'a/.house-autosave/snapshot-1764000000000.json'
const RECOVERED_COPY = 'a/.house-autosave/recovered-1764000000000.json'
const READ_FAILURE = 'the copy cannot be read'

function failureOfDecoding(bytes: Uint8Array) {
  const decoded = decodeDocument(bytes)
  if (decoded.ok) throw new Error('Expected the codec to fail on these bytes')
  return decoded.failure
}

/** The project as a save stores it: every save writes the schema revision of this build. */
function asThisBuildStoresIt(project: Project): Project {
  return { ...project, meta: { ...project.meta, schemaRevision: CURRENT_SCHEMA_REVISION } }
}

/** Test support: rejects each read of a recovery copy and passes everything else through. */
class UnreadableCopiesDirectory extends PassThroughDirectory {
  override readFile(path: string): Promise<Uint8Array | undefined> {
    if (path.includes('.house-autosave/')) return Promise.reject(new Error(READ_FAILURE))
    return super.readFile(path)
  }
}

describe('a read of a plan file that does not decode', () => {
  it('says that a plan file with no bytes is empty', async () => {
    const store = storeOver(await rootHolding(NO_BYTES))

    expect(await store.read('a')).toStrictEqual({
      ok: false,
      failure: { kind: 'decode', decode: failureOfDecoding(NO_BYTES), emptyFile: true },
    })
  })

  it('does not call a plan file with bytes empty', async () => {
    const store = storeOver(await rootHolding(NOT_JSON))

    expect(await store.read('a')).toStrictEqual({
      ok: false,
      failure: { kind: 'decode', decode: failureOfDecoding(NOT_JSON) },
    })
  })
})

describe('the removal of an empty plan file', () => {
  it('removes a plan file with no bytes and no other file', async () => {
    const root = await rootHolding(NO_BYTES)
    await root.writeFile(ROLLING_SNAPSHOT, currentBytes())

    await storeOver(root).removeEmptyPlanFile('a')

    expect(Object.keys(await treeOf(root))).toEqual([ROLLING_SNAPSHOT])
  })

  it.each([
    ['a sound plan file', currentBytes()],
    ['a plan file that is not JSON', NOT_JSON],
    ['a project with no plan file', undefined],
  ])('does nothing to %s', async (_label, bytes) => {
    const root = await rootHolding(bytes)
    await root.writeFile(ROLLING_SNAPSHOT, NO_BYTES)
    const before = await treeOf(root)

    await storeOver(root).removeEmptyPlanFile('a')

    expect(await treeOf(root)).toEqual(before)
  })
})

describe('a save over a plan file with no bytes', () => {
  it('writes the project, keeps no copy of the empty file, and reports no unreadable file', async () => {
    const root = await rootHolding(NO_BYTES)
    const store = storeOver(root)

    const report = await store.save('a', soundProject())

    expect(report.graftDropped).toBeUndefined()
    expect(await backupsOf(root)).toEqual([])
    expect(await readProject(store, 'a')).toEqual(asThisBuildStoresIt(soundProject()))
  })
})

describe('a save over a plan file that has bytes', () => {
  it('carries the data that this build does not know into the new file', async () => {
    const stored = JSON.parse(new TextDecoder().decode(currentBytes())) as object
    const root = await rootHolding(
      new TextEncoder().encode(JSON.stringify({ ...stored, fromAnotherBuild: 'kept' })),
    )

    await storeOver(root).save('a', soundProject())

    const written = new TextDecoder().decode(await root.readFile(DOCUMENT_PATH))
    expect(JSON.parse(written)).toMatchObject({ fromAnotherBuild: 'kept' })
  })

  it('keeps a copy of a file that it cannot read', async () => {
    const root = await rootHolding(NOT_JSON)

    await storeOver(root).save('a', soundProject())

    expect(await backupsOf(root)).toHaveLength(1)
  })
})

describe('whether a project has a copy to restore', () => {
  it.each([
    ['a rolling snapshot that decodes', ROLLING_SNAPSHOT],
    ['a recovered copy that decodes', RECOVERED_COPY],
  ])('says yes for %s', async (_label, path) => {
    const root = await rootHolding(NO_BYTES)
    await root.writeFile(path, currentBytes())

    expect(await storeOver(root).snapshots('a').hasRestorableCopy()).toBe(true)
  })

  it.each([
    ['no copy', undefined],
    ['an empty snapshot', NO_BYTES],
    ['a snapshot that does not decode', NOT_JSON],
  ])('says no for %s, and leaves the files as they are', async (_label, bytes) => {
    const root = await rootHolding(NO_BYTES)
    if (bytes !== undefined) await root.writeFile(ROLLING_SNAPSHOT, bytes)
    const before = await treeOf(root)

    expect(await storeOver(root).snapshots('a').hasRestorableCopy()).toBe(false)
    expect(await treeOf(root)).toEqual(before)
    expect(before).toHaveProperty([DOCUMENT_PATH])
  })

  it('rejects when a copy cannot be read', async () => {
    const root = await rootHolding(NO_BYTES)
    await root.writeFile(ROLLING_SNAPSHOT, currentBytes())
    const store = storeOver(new UnreadableCopiesDirectory(root))

    await expect(store.snapshots('a').hasRestorableCopy()).rejects.toThrow(READ_FAILURE)
  })
})
