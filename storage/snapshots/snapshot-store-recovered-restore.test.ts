// @vitest-environment node
// Pure storage logic; node aligns TextEncoder/Uint8Array realms with serialization.
import { describe, expect, it } from 'vitest'
import {
  CURRENT_SCHEMA_REVISION,
  CURRENT_SCHEMA_VERSION,
  createEmptyProject,
  type Project,
} from '../../core'
import { versionFixtureBytes } from '../../tests/fixtures/projects/versions'
import {
  bytesOf,
  fixtureDocument,
  metaOf,
} from '../../tests/fixtures/projects/versions/fixture-documents'
import type { DirectoryPort } from '../fs/directory-port'
import { InMemoryDirectory } from '../fs/in-memory-directory'
import {
  AUTOSAVE_DIRECTORY,
  backupPathOf,
  holding,
  notJson,
  NOT_A_PROJECT_VERSION,
} from './snapshot-set-aside-test-kit'
import { SnapshotStore } from './snapshot-store'

const OLDEST_FIXTURE_VERSION = 8
const NEWER_VERSION = CURRENT_SCHEMA_VERSION + 1
const ROLLING_SNAPSHOT_NAME = 'snapshot-1.json'
const RECOVERED_COPY_NAME = 'recovered-2.json'

function autosavePath(name: string): string {
  return `${AUTOSAVE_DIRECTORY}/${name}`
}

function projectNamed(name: string): Project {
  return createEmptyProject({ name, units: 'imperial', period: 'modern', appVersion: '0.0.0' })
}

/** The document a store hands back: the saved project, stamped with the revision of this build. */
function withCurrentRevision(project: Project): Project {
  return { ...project, meta: { ...project.meta, schemaRevision: CURRENT_SCHEMA_REVISION } }
}

/** A `now` that returns each supplied timestamp in turn across successive calls. */
function clockReturning(...timestamps: number[]): () => number {
  let index = 0
  return () => {
    const timestamp = timestamps[index]
    if (timestamp === undefined) {
      throw new Error(
        `clock called ${index + 1} times but only ${timestamps.length} timestamps given`,
      )
    }
    index += 1
    return timestamp
  }
}

function fromNewerBuild(): Uint8Array {
  const document = fixtureDocument(CURRENT_SCHEMA_VERSION)
  metaOf(document).schemaVersion = NEWER_VERSION
  return bytesOf(document)
}

async function sortedAutosaveNames(directory: InMemoryDirectory): Promise<string[]> {
  return (await directory.list(AUTOSAVE_DIRECTORY)).sort()
}

describe('SnapshotStore recovered copy reads', () => {
  it('restores the recovered copy before a newer rolling snapshot', async () => {
    const store = new SnapshotStore(new InMemoryDirectory(), { now: clockReturning(1, 2) })
    await store.writeSnapshot(projectNamed('A'))
    await store.setAsideRecoveredCopy()
    await store.writeSnapshot(projectNamed('B'))

    expect(await store.restore()).toEqual(withCurrentRevision(projectNamed('A')))
    expect(await store.restoreDecoded()).toMatchObject({
      ok: true,
      value: { project: { meta: { name: 'A' } } },
    })
  })

  it('counts a recovered copy as recoverable after a prune', async () => {
    const store = new SnapshotStore(new InMemoryDirectory(), { now: clockReturning(1) })
    await store.writeSnapshot(projectNamed('A'))
    await store.setAsideRecoveredCopy()

    await store.prune()

    expect(await store.isRecoverable()).toBe(true)
  })

  it('restores a recovered earlier-schema copy at the current schema version', async () => {
    const directory = await holding({
      [autosavePath('recovered-7.json')]: versionFixtureBytes(OLDEST_FIXTURE_VERSION),
    })

    const restored = await new SnapshotStore(directory).restore()

    expect(restored?.meta.schemaVersion).toBe(CURRENT_SCHEMA_VERSION)
  })

  it('reads the rolling snapshot past an empty recovered copy left by a stopped write', async () => {
    const directory = await holding({ [autosavePath('recovered-9.json')]: new Uint8Array() })
    const store = new SnapshotStore(directory, { now: clockReturning(3) })
    await store.writeSnapshot(projectNamed('Rolling'))

    expect(await store.restore()).toEqual(withCurrentRevision(projectNamed('Rolling')))
    expect(await store.restoreDecoded()).toMatchObject({
      ok: true,
      value: { project: { meta: { name: 'Rolling' } } },
    })
    expect(await store.isRecoverable()).toBe(true)
  })

  it('restores the recovered copy with the highest number, not the highest name text', async () => {
    const directory = await holding({
      [autosavePath('recovered-9.json')]: bytesOf(projectNamed('Nine')),
      [autosavePath('recovered-10.json')]: bytesOf(projectNamed('Ten')),
    })

    const restored = await new SnapshotStore(directory).restore()

    expect(restored?.meta.name).toBe('Ten')
  })

  it('does not count an empty recovered copy on its own as recoverable', async () => {
    const directory = await holding({ [autosavePath('recovered-9.json')]: new Uint8Array() })
    const store = new SnapshotStore(directory)

    expect(await store.isRecoverable()).toBe(false)
    expect(await store.restore()).toBeUndefined()
    expect(await store.restoreDecoded()).toBeUndefined()
  })
})

describe('SnapshotStore recovered copy removal', () => {
  it('removes the recovered copy and nothing else', async () => {
    const directory = await holding({
      [autosavePath('recovered-1.json')]: Uint8Array.of(1),
      [autosavePath('snapshot-2.json')]: Uint8Array.of(2),
      [autosavePath('session-start.json')]: Uint8Array.of(3),
      [autosavePath('notes.txt')]: Uint8Array.of(4),
    })
    const store = new SnapshotStore(directory)

    await store.removeRecoveredCopy()

    expect(await sortedAutosaveNames(directory)).toEqual([
      'notes.txt',
      'session-start.json',
      'snapshot-2.json',
    ])
    expect(await store.isRecoverable()).toBe(true)
  })

  it('a removal with no recovered copy resolves and removes nothing', async () => {
    const directory = await holding({
      [autosavePath('snapshot-2.json')]: Uint8Array.of(2),
      [autosavePath('session-start.json')]: Uint8Array.of(3),
      [autosavePath('notes.txt')]: Uint8Array.of(4),
    })

    await expect(new SnapshotStore(directory).removeRecoveredCopy()).resolves.toBeUndefined()

    expect(await sortedAutosaveNames(directory)).toEqual([
      'notes.txt',
      'session-start.json',
      'snapshot-2.json',
    ])
  })
})

describe('SnapshotStore refused recovered copies', () => {
  it('moves a recovered copy that does not decode to the backups', async () => {
    const bytes = notJson()
    const directory = await holding({ [autosavePath('recovered-1.json')]: bytes })

    expect(await new SnapshotStore(directory).setAsideRefused()).toBe(1)

    expect(await directory.readFile(backupPathOf(NOT_A_PROJECT_VERSION, bytes))).toEqual(bytes)
    expect(await sortedAutosaveNames(directory)).toEqual([])
  })

  it('moves a recovered copy from a newer build to the backups', async () => {
    const bytes = fromNewerBuild()
    const directory = await holding({ [autosavePath('recovered-1.json')]: bytes })
    const store = new SnapshotStore(directory)

    await store.setAsideRefused()

    expect(await store.restore()).toBeUndefined()
    expect(await directory.readFile(backupPathOf(NEWER_VERSION, bytes))).toEqual(bytes)
  })
})

/** Test support: passes every call through, but rejects the read of the one file named. */
function unreadableAt(inner: DirectoryPort, unreadablePath: string): DirectoryPort {
  return {
    readFile: (path) =>
      path === unreadablePath ? Promise.reject(new Error('unreadable')) : inner.readFile(path),
    writeFile: (path, bytes) => inner.writeFile(path, bytes),
    removeFile: (path) => inner.removeFile(path),
    list: (prefix) => inner.list(prefix),
    modifiedAt: (path) => inner.modifiedAt(path),
    removeTree: (prefix) => inner.removeTree(prefix),
    byteLengthOf: (path) => inner.byteLengthOf(path),
  }
}

describe('SnapshotStore restore with an unreadable recovered copy', () => {
  it('rejects and keeps both files instead of falling back to the rolling snapshot', async () => {
    const directory = await holding({
      [autosavePath(ROLLING_SNAPSHOT_NAME)]: bytesOf(projectNamed('Rolling')),
      [autosavePath(RECOVERED_COPY_NAME)]: bytesOf(projectNamed('Recovered')),
    })
    const store = new SnapshotStore(unreadableAt(directory, autosavePath(RECOVERED_COPY_NAME)))

    await expect(store.restore()).rejects.toThrow()

    expect(await sortedAutosaveNames(directory)).toEqual([
      RECOVERED_COPY_NAME,
      ROLLING_SNAPSHOT_NAME,
    ])
  })
})
