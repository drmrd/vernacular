import { describe, expect, it } from 'vitest'
import { CURRENT_SCHEMA_VERSION } from '../../core'
import { soundDocument, withMixedPaintEntries } from '../../core/repairs/repairs-test-kit'
import { bytesOf, fixtureDocument } from '../../tests/fixtures/projects/versions/fixture-documents'
import type { RecoveryCopyVerdict } from './recovery-copies'
import type { DirectoryPort } from '../fs/directory-port'
import { InMemoryDirectory } from '../fs/in-memory-directory'
import { FolderFiles } from '../project-files/folder-files'
import type { BackupKind } from './document-backups'
import { DocumentStore } from './document-store'
import {
  NOT_JSON,
  PassThroughDirectory,
  WriteLoggingDirectory,
  newerVersionBytes,
  backupNameOf,
  digestOf,
  rootHolding,
  storeOver,
  treeOf,
} from './document-store-test-kit'

const OLDER_VERSION = 9
const OLDER_SCHEMA_VERSION = 8
const AUTOSAVE = 'a/.house-autosave'
const BACKUPS = 'a/.house-backups'
const COPY_BYTES = new TextEncoder().encode('{"a copy":true}')
const FIRST = Date.UTC(2026, 10, 1, 8)
const SECOND = Date.UTC(2026, 10, 1, 9)
const THIRD = Date.UTC(2026, 10, 1, 10)
const FOURTH = Date.UTC(2026, 10, 1, 11)

const EVERY_BACKUP_KIND = [
  'pre-migration',
  'last-valid',
  'pre-repair',
  'refused-snapshot',
  'unreadable-previous',
  'replaced-by-second-file',
  'set-aside-second-file',
  'earlier-recovered-copy',
] as const satisfies readonly BackupKind[]

/** Test support: reports no time of modification for the file whose path ends with `unknownAt`. */
class UnknownTimeDirectory extends PassThroughDirectory {
  constructor(
    inner: DirectoryPort,
    private readonly unknownAt: string,
  ) {
    super(inner)
  }

  override async modifiedAt(path: string): Promise<string | undefined> {
    return path.endsWith(this.unknownAt) ? undefined : super.modifiedAt(path)
  }
}

/** Test support: rejects the read of the file whose path ends with `rejectedAt`. */
class RejectingReadDirectory extends PassThroughDirectory {
  constructor(
    inner: DirectoryPort,
    private readonly rejectedAt: string,
  ) {
    super(inner)
  }

  override readFile(path: string): Promise<Uint8Array | undefined> {
    if (path.endsWith(this.rejectedAt)) return Promise.reject(new Error('the read failed'))
    return super.readFile(path)
  }
}

/** A directory whose clock the test moves with `at`. */
async function clockedRoot(): Promise<{
  root: Awaited<ReturnType<typeof rootHolding>>
  at: (time: number) => void
}> {
  let clock = 0
  const root = await rootHolding(NOT_JSON, () => new Date(clock))
  return {
    root,
    at: (time) => {
      clock = time
    },
  }
}

/** Bytes that differ from every other label's, so copies made from them stay separate entries. */
function bytesLabeled(label: string): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(`{"a copy":"${label}"}`)
}

async function backupPath(
  kind: string,
  version = CURRENT_SCHEMA_VERSION,
  bytes = COPY_BYTES,
): Promise<string> {
  return `${BACKUPS}/${await backupNameOf(kind, version, bytes)}`
}

async function writeBackup(root: DirectoryPort, kind: string, label: string): Promise<string> {
  const bytes = bytesLabeled(label)
  const path = await backupPath(kind, CURRENT_SCHEMA_VERSION, bytes)
  await root.writeFile(path, bytes)
  return path
}

function relative(path: string): string {
  return path.slice('a/'.length)
}

describe('the recovery copies of a stored project', () => {
  it('lists each backup and recovery snapshot of a project newest first with its time', async () => {
    const { root, at } = await clockedRoot()
    at(FIRST)
    await root.writeFile(`${AUTOSAVE}/session-start.json`, bytesLabeled('session-start'))
    await root.writeFile(`${AUTOSAVE}/recovered-${SECOND}.json`, bytesLabeled('recovered'))
    await root.writeFile(`${AUTOSAVE}/snapshot-${THIRD}.json`, bytesLabeled('snapshot'))
    at(FOURTH)
    const backup = await writeBackup(root, 'last-valid', 'backup')

    const copies = await storeOver(root).recoveryCopies('a')

    expect(copies.map(({ path, kind, keptAt }) => ({ path, kind, keptAt }))).toEqual([
      { path: relative(backup), kind: 'last-valid', keptAt: new Date(FOURTH).toISOString() },
      {
        path: `.house-autosave/snapshot-${THIRD}.json`,
        kind: 'rolling-snapshot',
        keptAt: new Date(THIRD).toISOString(),
      },
      {
        path: `.house-autosave/recovered-${SECOND}.json`,
        kind: 'recovered-copy',
        keptAt: new Date(SECOND).toISOString(),
      },
      {
        path: '.house-autosave/session-start.json',
        kind: 'session-start',
        keptAt: new Date(FIRST).toISOString(),
      },
    ])
  })

  it('names the kind of every backup from its file name', async () => {
    const root = await rootHolding(NOT_JSON)
    const kinds: readonly string[] = EVERY_BACKUP_KIND
    for (const kind of kinds) await writeBackup(root, kind, kind)

    const copies = await storeOver(root).recoveryCopies('a')

    expect(copies.map(({ kind }) => kind).sort()).toEqual([...kinds].sort())
    for (const kind of kinds) {
      const named = copies.find(({ path }) => path.startsWith(`.house-backups/${kind}-v`))
      expect(named?.kind).toBe(kind)
    }
  })

  it('lists a legacy pre-migration copy in the autosave folder and a foreign file', async () => {
    const root = await rootHolding(NOT_JSON)
    await root.writeFile(`${AUTOSAVE}/pre-migration-v${OLDER_VERSION}.json`, bytesLabeled('legacy'))
    await root.writeFile(`${BACKUPS}/notes.json`, bytesLabeled('foreign'))

    const copies = await storeOver(root).recoveryCopies('a')

    expect(copies.map(({ path, kind }) => [path, kind]).sort()).toEqual([
      ['.house-autosave/pre-migration-v9.json', 'pre-migration'],
      ['.house-backups/notes.json', 'other'],
    ])
  })

  it('leaves out an empty file', async () => {
    const root = await rootHolding(NOT_JSON)
    await root.writeFile(`${AUTOSAVE}/recovered-${SECOND}.json`, new Uint8Array())
    await root.writeFile(`${AUTOSAVE}/snapshot-${THIRD}.json`, COPY_BYTES)

    const copies = await storeOver(root).recoveryCopies('a')

    expect(copies.map(({ path }) => path)).toEqual([`.house-autosave/snapshot-${THIRD}.json`])
  })

  it('puts a copy with no known time last', async () => {
    const { root, at } = await clockedRoot()
    at(FIRST)
    const unknown = await writeBackup(root, 'last-valid', 'unknown')
    const known = await writeBackup(root, 'pre-repair', 'known')

    const copies = await storeOver(new UnknownTimeDirectory(root, unknown)).recoveryCopies('a')

    expect(copies.map(({ path, keptAt }) => ({ path, keptAt }))).toEqual([
      { path: relative(known), keptAt: new Date(FIRST).toISOString() },
      { path: relative(unknown), keptAt: undefined },
    ])
  })

  it('lists the copies of two backups made at the same time by path, whichever was written first', async () => {
    const { root, at } = await clockedRoot()
    at(FIRST)
    const later = await writeBackup(root, 'pre-repair', 'later')
    const earlier = await writeBackup(root, 'last-valid', 'earlier')

    const copies = await storeOver(root).recoveryCopies('a')

    expect(copies.map(({ path }) => path)).toEqual([relative(earlier), relative(later)])
  })

  it('lists nothing for a project that a workspace store does not find any copy of', async () => {
    const root = await rootHolding(NOT_JSON)
    await root.writeFile(`${AUTOSAVE}/snapshot-${THIRD}.json`, COPY_BYTES)

    expect(await storeOver(root).recoveryCopies('zzz')).toEqual([])
  })

  it('lists nothing for a project that a folder store does not hold, though its own has copies', async () => {
    const folder = new InMemoryDirectory()
    await folder.writeFile('.house-autosave/snapshot-1.json', COPY_BYTES)
    const store = new DocumentStore(new FolderFiles('house', folder, { durable: true }))

    expect(await store.recoveryCopies('another')).toEqual([])
    expect((await store.recoveryCopies('house')).map(({ path }) => path)).toEqual([
      '.house-autosave/snapshot-1.json',
    ])
  })
})

describe('the verdict of each recovery copy of a stored project', () => {
  const snapshotAt = (time: number): string => `${AUTOSAVE}/snapshot-${time}.json`

  async function copiesOf(
    root: DirectoryPort,
  ): Promise<Record<string, { verdict: RecoveryCopyVerdict; digest: string }>> {
    const copies = await storeOver(root).recoveryCopies('a')
    return Object.fromEntries(
      copies.map(({ path, verdict, digest }) => [path, { verdict, digest }]),
    )
  }

  it('says which copies open and which do not', async () => {
    const root = await rootHolding(NOT_JSON)
    const notJson = await backupPath('last-valid')
    await root.writeFile(snapshotAt(FOURTH), bytesOf(soundDocument()))
    await root.writeFile(notJson, NOT_JSON)
    await root.writeFile(snapshotAt(THIRD), bytesOf(withMixedPaintEntries()))
    await root.writeFile(snapshotAt(SECOND), newerVersionBytes())

    const copies = await copiesOf(root)

    expect({
      sound: copies[relative(snapshotAt(FOURTH))]?.verdict,
      notJson: copies[relative(notJson)]?.verdict,
      mixedPaint: copies[relative(snapshotAt(THIRD))]?.verdict,
      newer: copies[relative(snapshotAt(SECOND))]?.verdict,
    }).toEqual({
      sound: { opens: true },
      notJson: { opens: false, reason: 'not-json' },
      mixedPaint: { opens: false, reason: 'format-rules' },
      newer: { opens: false, reason: 'newer-version' },
    })
  })

  it('opens a copy at an older version that migrates', async () => {
    const root = await rootHolding(NOT_JSON)
    const older = await backupPath('pre-migration', OLDER_SCHEMA_VERSION)
    await root.writeFile(older, bytesOf(fixtureDocument(OLDER_SCHEMA_VERSION)))

    const copies = await copiesOf(root)

    expect(copies[relative(older)]?.verdict).toEqual({ opens: true })
  })

  it("gives the digest of each copy's bytes", async () => {
    const root = await rootHolding(NOT_JSON)
    const bytes = bytesOf(soundDocument())
    await root.writeFile(snapshotAt(THIRD), bytes)

    const copies = await copiesOf(root)

    expect(copies[relative(snapshotAt(THIRD))]?.digest).toBe(await digestOf(bytes))
  })

  it('writes no file while it lists', async () => {
    const root = await rootHolding(NOT_JSON)
    await root.writeFile(
      await backupPath('pre-migration', OLDER_SCHEMA_VERSION),
      bytesOf(fixtureDocument(OLDER_SCHEMA_VERSION)),
    )
    await root.writeFile(await backupPath('last-valid'), COPY_BYTES)
    const before = await treeOf(root)
    const logged = new WriteLoggingDirectory(root)

    const copies = await storeOver(logged).recoveryCopies('a')

    expect(copies.map(({ verdict }) => verdict.opens).sort()).toEqual([false, true])
    expect(logged.writes).toEqual([])
    expect(await treeOf(root)).toEqual(before)
  })

  it('lists a copy whose read rejects as unreadable and lists the rest', async () => {
    const root = await rootHolding(NOT_JSON)
    const rejected = snapshotAt(THIRD)
    const sound = snapshotAt(SECOND)
    await root.writeFile(rejected, bytesOf(soundDocument()))
    await root.writeFile(sound, bytesOf(soundDocument()))

    const copies = await copiesOf(new RejectingReadDirectory(root, relative(rejected)))

    expect(copies[relative(rejected)]).toEqual({
      verdict: { opens: false, reason: 'unreadable' },
      digest: '',
    })
    expect(copies[relative(sound)]?.verdict).toEqual({ opens: true })
  })
})

describe('the recovery copies of a stored project that hold the same bytes', () => {
  const OTHER_BYTES = new TextEncoder().encode('{"another copy":true}')

  it('lists one entry for copies with the same bytes', async () => {
    const { root, at } = await clockedRoot()
    at(FIRST)
    await root.writeFile(`${AUTOSAVE}/recovered-${SECOND}.json`, COPY_BYTES)
    await root.writeFile(`${AUTOSAVE}/snapshot-${SECOND}.json`, COPY_BYTES)
    await root.writeFile(`${AUTOSAVE}/snapshot-${THIRD}.json`, OTHER_BYTES)
    at(FOURTH)
    const backup = await backupPath('last-valid')
    await root.writeFile(backup, COPY_BYTES)

    const copies = await storeOver(root).recoveryCopies('a')

    expect(copies.map(({ path, keptAt }) => ({ path, keptAt }))).toEqual([
      { path: relative(backup), keptAt: new Date(FOURTH).toISOString() },
      { path: `.house-autosave/snapshot-${THIRD}.json`, keptAt: new Date(THIRD).toISOString() },
    ])
  })

  it('keeps the autosave path of copies with the same bytes and the same time', async () => {
    const { root, at } = await clockedRoot()
    at(THIRD)
    const backup = await backupPath('last-valid')
    await root.writeFile(backup, COPY_BYTES)
    await root.writeFile(`${AUTOSAVE}/snapshot-${THIRD}.json`, COPY_BYTES)

    const copies = await storeOver(root).recoveryCopies('a')

    expect(copies.map(({ path }) => path)).toEqual([`.house-autosave/snapshot-${THIRD}.json`])
  })

  it('never merges two copies whose reads rejected', async () => {
    const root = await rootHolding(NOT_JSON)
    await root.writeFile(`${BACKUPS}/one-same.json`, COPY_BYTES)
    await root.writeFile(`${BACKUPS}/two-same.json`, COPY_BYTES)

    const copies = await storeOver(new RejectingReadDirectory(root, '-same.json')).recoveryCopies(
      'a',
    )

    expect(copies.map(({ path, digest }) => [path, digest]).sort()).toEqual([
      ['.house-backups/one-same.json', ''],
      ['.house-backups/two-same.json', ''],
    ])
  })
})
