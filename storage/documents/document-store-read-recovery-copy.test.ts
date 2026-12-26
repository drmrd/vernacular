import { describe, expect, it } from 'vitest'
import { CURRENT_SCHEMA_VERSION } from '../../core'
import { soundDocument, withMixedPaintEntries } from '../../core/repairs/repairs-test-kit'
import { bytesOf, metaOf } from '../../tests/fixtures/projects/versions/fixture-documents'
import type { DirectoryPort } from '../fs/directory-port'
import { InMemoryDirectory } from '../fs/in-memory-directory'
import { FolderFiles } from '../project-files/folder-files'
import { DocumentStore } from './document-store'
import {
  NOT_JSON,
  ReadCountingDirectory,
  digestOf,
  rootHolding,
  storeOver,
  treeOf,
  writeBackup,
  writeOlderBackup,
} from './document-store-test-kit'

const SNAPSHOT = 'a/.house-autosave/snapshot-1764000000000.json'
const SNAPSHOT_NAME = 'Alder Street Cottage'

/** The bytes of a sound document that carries the name of the project that it holds. */
function namedBytes(name: string): Uint8Array {
  const document = soundDocument()
  metaOf(document).name = name
  return bytesOf(document)
}

/** What the listing says of the copy that sits at `path` from the root, as a choice carries it. */
async function listed(
  root: DirectoryPort,
  path: string,
): Promise<{ path: string; digest: string }> {
  const copies = await storeOver(root).recoveryCopies('a')
  const copy = copies.find((candidate) => candidate.path === path.slice('a/'.length))
  if (copy === undefined) throw new Error(`the listing holds no copy at ${path}`)
  return { path: copy.path, digest: copy.digest }
}

describe('reading a listed recovery copy of a stored project back as a project', () => {
  it('gives the project of a copy that opens', async () => {
    const root = await rootHolding(NOT_JSON)
    await root.writeFile(SNAPSHOT, namedBytes(SNAPSHOT_NAME))
    const chosen = await listed(root, SNAPSHOT)

    const read = await storeOver(root).readRecoveryCopy('a', chosen)

    expect(read.ok && read.project.meta.name).toBe(SNAPSHOT_NAME)
  })

  it('gives the migrated project of an older copy and writes nothing', async () => {
    const root = await rootHolding(NOT_JSON)
    const older = await writeOlderBackup(root)
    const chosen = await listed(root, older)
    const before = await treeOf(root)

    const read = await storeOver(root).readRecoveryCopy('a', chosen)

    expect(read.ok && read.project.meta.schemaVersion).toBe(CURRENT_SCHEMA_VERSION)
    expect(await treeOf(root)).toEqual(before)
  })

  it('refuses a copy whose bytes changed since the list', async () => {
    const root = await rootHolding(NOT_JSON)
    await root.writeFile(SNAPSHOT, namedBytes(SNAPSHOT_NAME))
    const chosen = await listed(root, SNAPSHOT)
    await root.writeFile(SNAPSHOT, namedBytes('Another Name'))

    const read = await storeOver(root).readRecoveryCopy('a', chosen)

    expect(read).toEqual({ ok: false, reason: 'changed' })
  })

  it('refuses a copy that is gone', async () => {
    const root = await rootHolding(NOT_JSON)
    await root.writeFile(SNAPSHOT, namedBytes(SNAPSHOT_NAME))
    const chosen = await listed(root, SNAPSHOT)
    await root.removeFile(SNAPSHOT)

    const read = await storeOver(root).readRecoveryCopy('a', chosen)

    expect(read).toEqual({ ok: false, reason: 'changed' })
  })

  it('refuses an empty file, though its digest is the one that was asked for', async () => {
    const root = await rootHolding(NOT_JSON)
    await root.writeFile(SNAPSHOT, new Uint8Array())
    const chosen = { path: SNAPSHOT.slice('a/'.length), digest: await digestOf(new Uint8Array()) }

    const read = await storeOver(root).readRecoveryCopy('a', chosen)

    expect(read).toEqual({ ok: false, reason: 'changed' })
  })

  it.each([
    'vernacular.json',
    '/vernacular.json',
    '../b/vernacular.json',
    '.house-backups/../vernacular.json',
    '.house-backups/..',
    '.house-backups/.',
    '.house-backups/',
    'notes/copy.json',
    '.house-backups/nested/copy.json',
    '.house-autosave/sub/x',
  ])(
    'refuses the path %s, which is not a recovery copy, though a file there matches',
    async (path) => {
      const sound = namedBytes(SNAPSHOT_NAME)
      const root = await rootHolding(sound)
      await root.writeFile('b/vernacular.json', sound)
      await root.writeFile(`a/${path}`, sound)
      const counting = new ReadCountingDirectory(root)

      const read = await storeOver(counting).readRecoveryCopy('a', {
        path,
        digest: await digestOf(sound),
      })

      expect(read).toEqual({ ok: false, reason: 'changed' })
      expect(counting.reads).toBe(0)
    },
  )

  it('refuses a copy of a project that the store does not hold', async () => {
    const folder = new InMemoryDirectory()
    const bytes = namedBytes(SNAPSHOT_NAME)
    const path = '.house-autosave/snapshot-1764000000000.json'
    await folder.writeFile(path, bytes)
    const store = new DocumentStore(new FolderFiles('p', folder, { durable: true }))

    const read = await store.readRecoveryCopy('other', { path, digest: await digestOf(bytes) })

    expect(read).toEqual({ ok: false, reason: 'changed' })
  })

  it.each([
    ['is not JSON', NOT_JSON],
    ['breaks a rule of the format', bytesOf(withMixedPaintEntries())],
  ])('refuses a copy that does not open because it %s', async (_why, bytes) => {
    const root = await rootHolding(NOT_JSON)
    const broken = await writeBackup(root, 'last-valid', new Uint8Array(bytes))
    const chosen = await listed(root, broken)

    const read = await storeOver(root).readRecoveryCopy('a', chosen)

    expect(read).toEqual({ ok: false, reason: 'does-not-open' })
  })
})
