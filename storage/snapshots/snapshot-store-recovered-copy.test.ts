// @vitest-environment node
// Pure storage logic; node aligns TextEncoder/Uint8Array realms with serialization.
import { describe, expect, it } from 'vitest'
import { createEmptyProject, type Project } from '../../core'
import { versionFixtureBytes } from '../../tests/fixtures/projects/versions'
import { PassThroughDirectory, WriteLoggingDirectory } from '../documents/document-store-test-kit'
import { InMemoryDirectory } from '../fs/in-memory-directory'
import { BACKUP_DIRECTORY } from './snapshot-set-aside-test-kit'
import { SnapshotStore } from './snapshot-store'

const AUTOSAVE_DIRECTORY = '.house-autosave'
const OLDEST_FIXTURE_VERSION = 8

function autosavePath(name: string): string {
  return `${AUTOSAVE_DIRECTORY}/${name}`
}

function projectNamed(name: string): Project {
  return createEmptyProject({ name, units: 'imperial', period: 'modern', appVersion: '0.0.0' })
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

async function recoveredNamesIn(directory: InMemoryDirectory): Promise<string[]> {
  const names = await directory.list(AUTOSAVE_DIRECTORY)
  return names.filter((name) => name.startsWith('recovered-'))
}

/**
 * Fails the first write of a recovered copy the way the file system backend can: the file is
 * created empty, and then the write throws.
 */
class FirstRecoveredWriteFails extends PassThroughDirectory {
  private failed = false

  override async writeFile(path: string, bytes: Uint8Array): Promise<void> {
    if (this.failed || !path.startsWith(autosavePath('recovered-'))) {
      return super.writeFile(path, bytes)
    }
    this.failed = true
    await super.writeFile(path, new Uint8Array())
    throw new DOMException('full', 'QuotaExceededError')
  }
}

describe('SnapshotStore recovered copy', () => {
  it('sets the newest rolling snapshot aside as the recovered copy, byte for byte', async () => {
    const directory = new InMemoryDirectory()
    const store = new SnapshotStore(directory, { now: clockReturning(1, 2) })
    await store.writeSnapshot(projectNamed('A'))
    await store.writeSnapshot(projectNamed('B'))

    await store.setAsideRecoveredCopy()

    expect(await directory.readFile(autosavePath('recovered-2.json'))).toEqual(
      await directory.readFile(autosavePath('snapshot-2.json')),
    )
    expect(await recoveredNamesIn(directory)).toEqual(['recovered-2.json'])
  })

  it('a prune leaves the recovered copy', async () => {
    const directory = new InMemoryDirectory()
    const store = new SnapshotStore(directory, { now: clockReturning(1, 2) })
    await store.writeSnapshot(projectNamed('A'))
    await store.writeSnapshot(projectNamed('B'))
    await store.setAsideRecoveredCopy()

    await store.prune()

    expect(await directory.list(AUTOSAVE_DIRECTORY)).toEqual(['recovered-2.json'])
  })

  it('the rolling cap never removes the recovered copy', async () => {
    const cap = 2
    const directory = new InMemoryDirectory()
    const store = new SnapshotStore(directory, {
      maxSnapshots: cap,
      now: clockReturning(1, 2, 3, 4, 5),
    })
    await store.writeSnapshot(projectNamed('Crash copy'))
    const crashCopy = await directory.readFile(autosavePath('snapshot-1.json'))
    await store.setAsideRecoveredCopy()

    for (let write = 0; write < 4; write += 1) {
      await store.writeSnapshot(projectNamed('Later edit'))
    }

    expect(await directory.readFile(autosavePath('recovered-1.json'))).toEqual(crashCopy)
    const names = await directory.list(AUTOSAVE_DIRECTORY)
    expect(names.filter((name) => name.startsWith('snapshot-'))).toHaveLength(cap)
  })

  it('a second set-aside of the same snapshot writes nothing', async () => {
    const directory = new WriteLoggingDirectory(new InMemoryDirectory())
    const store = new SnapshotStore(directory, { now: clockReturning(1) })
    await store.writeSnapshot(projectNamed('A'))
    await store.setAsideRecoveredCopy()
    const writesBefore = [...directory.writes]

    await store.setAsideRecoveredCopy()

    expect(directory.writes).toEqual(writesBefore)
  })

  it('sets nothing aside when no rolling snapshot exists', async () => {
    const directory = new InMemoryDirectory()
    const store = new SnapshotStore(directory)

    await expect(store.setAsideRecoveredCopy()).resolves.toBeUndefined()

    expect(await recoveredNamesIn(directory)).toEqual([])
  })

  it('sets nothing aside from a foreign file that only looks like a snapshot', async () => {
    const directory = new InMemoryDirectory()
    await directory.writeFile(autosavePath('snapshot-notes.txt'), Uint8Array.of(1, 2))
    await directory.writeFile(autosavePath('snapshot-abc.json'), Uint8Array.of(3, 4))
    const store = new SnapshotStore(directory)

    await store.setAsideRecoveredCopy()

    expect(await recoveredNamesIn(directory)).toEqual([])
    expect(await directory.readFile(autosavePath('snapshot-notes.txt'))).toEqual(
      Uint8Array.of(1, 2),
    )
    expect(await directory.readFile(autosavePath('snapshot-abc.json'))).toEqual(Uint8Array.of(3, 4))
  })

  it('keeps an earlier-schema snapshot as it was stored', async () => {
    const stored = versionFixtureBytes(OLDEST_FIXTURE_VERSION)
    const directory = new InMemoryDirectory()
    await directory.writeFile(autosavePath('snapshot-7.json'), stored)
    const store = new SnapshotStore(directory)

    await store.setAsideRecoveredCopy()

    expect(await directory.readFile(autosavePath('recovered-7.json'))).toEqual(stored)
  })

  it('sets nothing aside when a recovered copy is as new as every rolling snapshot', async () => {
    const directory = new InMemoryDirectory()
    await directory.writeFile(autosavePath('recovered-3.json'), Uint8Array.of(9))
    await directory.writeFile(autosavePath('snapshot-3.json'), Uint8Array.of(3))
    const store = new SnapshotStore(directory)

    await store.setAsideRecoveredCopy()

    expect(await recoveredNamesIn(directory)).toEqual(['recovered-3.json'])
    expect(await directory.readFile(autosavePath('recovered-3.json'))).toEqual(Uint8Array.of(9))
    expect(await directory.list(BACKUP_DIRECTORY)).toEqual([])
  })
})

describe('SnapshotStore recovered copy beside leftover and foreign files', () => {
  it('a failed write leaves no recovered copy behind, and a later call writes it', async () => {
    const inner = new InMemoryDirectory()
    const store = new SnapshotStore(new FirstRecoveredWriteFails(inner), {
      now: clockReturning(3),
    })
    await store.writeSnapshot(projectNamed('A'))

    await expect(store.setAsideRecoveredCopy()).rejects.toThrow('full')

    expect(await recoveredNamesIn(inner)).toEqual([])

    await store.setAsideRecoveredCopy()

    expect(await inner.readFile(autosavePath('recovered-3.json'))).toEqual(
      await inner.readFile(autosavePath('snapshot-3.json')),
    )
  })

  it('a failed write whose cleanup also fails still rejects with the write error', async () => {
    const directory = new FirstRecoveredWriteFails(new InMemoryDirectory())
    directory.removeFile = () => Promise.reject(new Error('the file cannot be removed'))
    const store = new SnapshotStore(directory, { now: clockReturning(3) })
    await store.writeSnapshot(projectNamed('A'))

    await expect(store.setAsideRecoveredCopy()).rejects.toThrow('full')
  })

  it.each(['recovered-3.json', 'recovered-9.json'])(
    'does not count an empty %s left by a stopped write as a copy',
    async (leftover) => {
      const directory = new InMemoryDirectory()
      await directory.writeFile(autosavePath(leftover), new Uint8Array())
      await directory.writeFile(autosavePath('snapshot-3.json'), Uint8Array.of(3))
      const store = new SnapshotStore(directory)

      await store.setAsideRecoveredCopy()

      expect(await directory.readFile(autosavePath('recovered-3.json'))).toEqual(Uint8Array.of(3))
    },
  )

  it.each([
    'recovered-.json',
    'recovered-0x1f.json',
    'recovered-1e3.json',
    'recovered-9.text',
    'unrelated-9.json',
  ])('does not take the foreign file %s for a recovered copy', async (foreign) => {
    const directory = new InMemoryDirectory()
    await directory.writeFile(autosavePath(foreign), Uint8Array.of(9))
    await directory.writeFile(autosavePath('snapshot-0.json'), Uint8Array.of(3))
    const store = new SnapshotStore(directory)

    await store.setAsideRecoveredCopy()

    expect(await directory.readFile(autosavePath('recovered-0.json'))).toEqual(Uint8Array.of(3))
    expect(await directory.readFile(autosavePath(foreign))).toEqual(Uint8Array.of(9))
  })
})
