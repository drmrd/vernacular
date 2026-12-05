import { describe, expect, it } from 'vitest'
import { CURRENT_SCHEMA_VERSION } from '../../core'
import type { DirectoryPort } from '../fs/directory-port'
import { InMemoryDirectory } from '../fs/in-memory-directory'
import { FolderFiles } from '../project-files/folder-files'
import type { BackupKind } from './document-backups'
import { DocumentStore } from './document-store'
import {
  NOT_JSON,
  PassThroughDirectory,
  backupNameOf,
  rootHolding,
  storeOver,
} from './document-store-test-kit'

const OLDER_VERSION = 9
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

async function backupPath(kind: string, version = CURRENT_SCHEMA_VERSION): Promise<string> {
  return `${BACKUPS}/${await backupNameOf(kind, version, COPY_BYTES)}`
}

function relative(path: string): string {
  return path.slice('a/'.length)
}

describe('the recovery copies of a stored project', () => {
  it('lists each backup and recovery snapshot of a project newest first with its time', async () => {
    const { root, at } = await clockedRoot()
    at(FIRST)
    await root.writeFile(`${AUTOSAVE}/session-start.json`, COPY_BYTES)
    await root.writeFile(`${AUTOSAVE}/recovered-${SECOND}.json`, COPY_BYTES)
    await root.writeFile(`${AUTOSAVE}/snapshot-${THIRD}.json`, COPY_BYTES)
    at(FOURTH)
    const backup = await backupPath('last-valid')
    await root.writeFile(backup, COPY_BYTES)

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
    for (const kind of kinds) await root.writeFile(await backupPath(kind), COPY_BYTES)

    const copies = await storeOver(root).recoveryCopies('a')

    expect(copies.map(({ kind }) => kind).sort()).toEqual([...kinds].sort())
    for (const kind of kinds) {
      const named = copies.find(({ path }) => path.startsWith(`.house-backups/${kind}-v`))
      expect(named?.kind).toBe(kind)
    }
  })

  it('lists a legacy pre-migration copy in the autosave folder and a foreign file', async () => {
    const root = await rootHolding(NOT_JSON)
    await root.writeFile(`${AUTOSAVE}/pre-migration-v${OLDER_VERSION}.json`, COPY_BYTES)
    await root.writeFile(`${BACKUPS}/notes.json`, COPY_BYTES)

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
    const unknown = await backupPath('last-valid')
    const known = await backupPath('pre-repair')
    await root.writeFile(unknown, COPY_BYTES)
    await root.writeFile(known, COPY_BYTES)

    const copies = await storeOver(new UnknownTimeDirectory(root, unknown)).recoveryCopies('a')

    expect(copies.map(({ path, keptAt }) => ({ path, keptAt }))).toEqual([
      { path: relative(known), keptAt: new Date(FIRST).toISOString() },
      { path: relative(unknown), keptAt: undefined },
    ])
  })

  it('lists the copies of two backups made at the same time by path, whichever was written first', async () => {
    const { root, at } = await clockedRoot()
    at(FIRST)
    const later = await backupPath('pre-repair')
    const earlier = await backupPath('last-valid')
    await root.writeFile(later, COPY_BYTES)
    await root.writeFile(earlier, COPY_BYTES)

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
