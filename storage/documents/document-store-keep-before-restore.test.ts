import { describe, expect, it } from 'vitest'
import { CURRENT_SCHEMA_VERSION } from '../../core'
import {
  currentBytes,
  renamed,
  soundProject,
} from '../../tests/storage/conformance/conformance-documents'
import { versionFixtureBytes } from '../../tests/fixtures/projects/versions'
import type { DirectoryPort } from '../fs/directory-port'
import { secondDocumentFileName } from '../project-files/project-file-name'
import {
  BACKUP_DIRECTORY,
  BackupRefusingDirectory,
  DISK_FULL_MESSAGE,
  NOT_JSON,
  WriteLoggingDirectory,
  backupNameOf,
  backupsOf,
  newerVersionBytes,
  rootHolding,
  rootHoldingFiles,
  soundSecondFile,
  storeOver,
  treeOf,
  writeBackup,
  writeOlderBackup,
} from './document-store-test-kit'

const KIND = 'replaced-by-restore'
const OLDER_VERSION = 15

/** Bytes that an encode of the same project does not give, so that only a verbatim copy has them. */
function asAnotherProgramWroteIt(bytes: Uint8Array): Uint8Array {
  return new Uint8Array([...bytes, ...new TextEncoder().encode('\n\n')])
}

/** The copies of the project `a` that were kept before a restore. */
async function keptCopies(root: DirectoryPort) {
  const backups = await backupsOf(root)
  return backups.filter(({ name }) => name.startsWith(`${KIND}-`))
}

/** The one copy of `bytes`, as the backup directory lists it. */
async function copyOf(bytes: Uint8Array, version = CURRENT_SCHEMA_VERSION) {
  return [{ name: await backupNameOf(KIND, version, bytes), bytes }]
}

describe('the plan file that the store keeps before a restore', () => {
  it.each([
    ['alone', {}],
    ['beside a second file that no save writes to', { second: soundSecondFile() }],
  ])('is vernacular.json byte for byte, when it is %s', async (_name, others) => {
    const main = asAnotherProgramWroteIt(currentBytes())
    const root = await rootHoldingFiles({ main, ...others })
    const before = await treeOf(root)

    await storeOver(root).keepBeforeRestore('a')

    const after = await treeOf(root)
    const kept = `${BACKUP_DIRECTORY}/${await backupNameOf(KIND, CURRENT_SCHEMA_VERSION, main)}`
    expect(after).toEqual({ ...before, [kept]: Array.from(main) })
  })

  it('is written once for the same bytes', async () => {
    const logged = new WriteLoggingDirectory(await rootHolding(currentBytes()))
    const store = storeOver(logged)

    await store.keepBeforeRestore('a')

    await expect(store.keepBeforeRestore('a')).resolves.toBeUndefined()
    expect(logged.writes).toHaveLength(1)
  })

  it('is the one backup that its own removal takes away', async () => {
    const root = await rootHolding(currentBytes())
    await writeBackup(root, KIND, asAnotherProgramWroteIt(currentBytes()))
    await writeOlderBackup(root)
    const before = await treeOf(root)

    const copy = await storeOver(root).keepBeforeRestore('a')
    await copy?.remove()

    expect(copy).toBeDefined()
    expect(await treeOf(root)).toEqual(before)
  })

  it('is kept again, beside the first copy, after a save that changed the project', async () => {
    const root = await rootHolding(currentBytes())
    const store = storeOver(root)

    await store.keepBeforeRestore('a')
    await store.save('a', renamed(soundProject(), 'Changed between two restores'))
    await store.keepBeforeRestore('a')

    expect(await keptCopies(root)).toHaveLength(2)
  })

  it.each([
    ['there is no plan file', undefined],
    ['the plan file is empty', new Uint8Array()],
  ])('is not there when %s', async (_name, main) => {
    const root = await rootHolding(main)

    await expect(storeOver(root).keepBeforeRestore('a')).resolves.toBeUndefined()

    expect(await backupsOf(root)).toEqual([])
  })

  it('is the second file of this build when vernacular.json is from a newer build', async () => {
    const second = asAnotherProgramWroteIt(soundSecondFile())
    const root = await rootHoldingFiles({ main: newerVersionBytes(), second })

    await storeOver(root).keepBeforeRestore('a')

    expect(await backupsOf(root)).toEqual(await copyOf(second))
  })

  it.each([
    ['alone', {}],
    ['beside the second file of an even newer build', { aboveBuild: newerVersionBytes() }],
  ])('is not there when vernacular.json is from a newer build and is %s', async (_name, others) => {
    const root = await rootHoldingFiles({ main: newerVersionBytes(), ...others })

    await expect(storeOver(root).keepBeforeRestore('a')).resolves.toBeUndefined()

    expect(await backupsOf(root)).toEqual([])
  })

  it('is not the second file of an older build beside a newer vernacular.json', async () => {
    const root = await rootHoldingFiles({ main: newerVersionBytes() })
    const olderSecond = `a/${secondDocumentFileName(OLDER_VERSION)}`
    await root.writeFile(olderSecond, versionFixtureBytes(OLDER_VERSION))

    await expect(storeOver(root).keepBeforeRestore('a')).resolves.toBeUndefined()

    expect(await backupsOf(root)).toEqual([])
  })

  it('is kept under the schema version of its bytes, when that is an older one', async () => {
    const older = versionFixtureBytes(OLDER_VERSION)
    const root = await rootHolding(older)

    await storeOver(root).keepBeforeRestore('a')

    expect(await backupsOf(root)).toEqual(await copyOf(older, OLDER_VERSION))
  })

  it('is kept under version 0 when its bytes do not decode', async () => {
    const root = await rootHolding(NOT_JSON)

    await storeOver(root).keepBeforeRestore('a')

    expect(await backupsOf(root)).toEqual(await copyOf(NOT_JSON, 0))
  })

  it('rejects with the error of the directory, and changes nothing, when it cannot be written', async () => {
    const root = await rootHolding(currentBytes())
    const before = await treeOf(root)

    const keeping = storeOver(new BackupRefusingDirectory(root)).keepBeforeRestore('a')

    await expect(keeping).rejects.toThrow(DISK_FULL_MESSAGE)
    expect(await treeOf(root)).toEqual(before)
  })

  it('is listed among the recovery copies under its own kind', async () => {
    const root = await rootHolding(currentBytes())
    const store = storeOver(root)

    await store.keepBeforeRestore('a')

    const copies = await store.recoveryCopies('a')
    const name = await backupNameOf(KIND, CURRENT_SCHEMA_VERSION, currentBytes())
    expect(copies.map(({ kind, path }) => ({ kind, path }))).toEqual([
      { kind: KIND, path: `${BACKUP_DIRECTORY.slice('a/'.length)}/${name}` },
    ])
  })
})
