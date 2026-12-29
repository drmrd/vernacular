// @vitest-environment node
// Pure storage logic; node aligns TextEncoder/Uint8Array realms with serialization.
import { describe, expect, it } from 'vitest'
import { createEmptyProject } from '../../core'
import type { InMemoryDirectory } from '../fs/in-memory-directory'
import { AUTOSAVE_DIRECTORY, BACKUP_DIRECTORY, holding } from './snapshot-set-aside-test-kit'
import { SESSION_START_FILE, SnapshotStore } from './snapshot-store'

const SESSION_START_PATH = pathOf(SESSION_START_FILE)
const HIGHEST = 'snapshot-300.json'
const OLDER = 'snapshot-100.json'
const REPEAT = 'recovered-300.json'
const OTHER_TIME = 'recovered-400.json'
const BYTES = Uint8Array.of(1, 2, 3)

const PROJECT = createEmptyProject({
  name: 'Snap',
  units: 'imperial',
  period: 'modern',
  appVersion: '0.0.0',
})

function pathOf(name: string): string {
  return `${AUTOSAVE_DIRECTORY}/${name}`
}

/** A directory whose autosave folder holds these files, each with its bytes. */
function autosaveHolding(files: Record<string, Uint8Array>): Promise<InMemoryDirectory> {
  return holding(
    Object.fromEntries(Object.entries(files).map(([name, bytes]) => [pathOf(name), bytes])),
  )
}

/** A directory whose autosave folder holds these names, all with the same bytes. */
function autosaveNamed(...names: string[]): Promise<InMemoryDirectory> {
  return autosaveHolding(
    Object.fromEntries(names.map((name, index) => [name, Uint8Array.of(index)])),
  )
}

async function autosaveNamesOf(directory: InMemoryDirectory): Promise<string[]> {
  return (await directory.list(AUTOSAVE_DIRECTORY)).sort()
}

describe('releaseSpareCopies', () => {
  it('keeps the highest rolling snapshot, the recovered copy, and files of other names', async () => {
    const directory = await autosaveNamed(
      SESSION_START_FILE,
      OLDER,
      'snapshot-200.json',
      HIGHEST,
      'recovered-50.json',
      'notes.txt',
    )
    await directory.writeFile('vernacular.json', BYTES)
    await directory.writeFile(`${BACKUP_DIRECTORY}/kept.json`, BYTES)

    await new SnapshotStore(directory).releaseSpareCopies()

    expect(await autosaveNamesOf(directory)).toEqual(['notes.txt', 'recovered-50.json', HIGHEST])
    expect(await directory.readFile('vernacular.json')).toEqual(BYTES)
    expect(await directory.list(BACKUP_DIRECTORY)).toEqual(['kept.json'])
  })

  it('keeps the snapshot this store wrote beside a higher one of an earlier clock', async () => {
    const directory = await autosaveHolding({})
    await new SnapshotStore(directory, { now: () => 2000 }).writeSnapshot(PROJECT)
    const store = new SnapshotStore(directory, { now: () => 1000 })
    await store.writeSnapshot(PROJECT)
    await directory.writeFile(pathOf('snapshot-1500.json'), BYTES)
    expect(await autosaveNamesOf(directory)).toEqual([
      SESSION_START_FILE,
      'snapshot-1000.json',
      'snapshot-1500.json',
      'snapshot-2000.json',
    ])

    await store.releaseSpareCopies()

    expect(await autosaveNamesOf(directory)).toEqual(['snapshot-1000.json', 'snapshot-2000.json'])
  })

  it('keeps of its own snapshots only the last one that it wrote', async () => {
    const times = [1000, 1100]
    const directory = await autosaveNamed('snapshot-2000.json')
    const store = new SnapshotStore(directory, { now: () => times.shift() ?? 0 })
    await store.writeSnapshot(PROJECT)
    await store.writeSnapshot(PROJECT)

    await store.releaseSpareCopies()

    expect(await autosaveNamesOf(directory)).toEqual(['snapshot-1100.json', 'snapshot-2000.json'])
  })

  it('removes a snapshot name without a time when the store wrote nothing', async () => {
    const directory = await autosaveNamed(OLDER, HIGHEST, 'snapshot-abc.json')

    await new SnapshotStore(directory).releaseSpareCopies()

    expect(await autosaveNamesOf(directory)).toEqual([HIGHEST])
  })

  it('resolves when there is no autosave folder', async () => {
    const directory = await autosaveHolding({})

    await expect(new SnapshotStore(directory).releaseSpareCopies()).resolves.toBeUndefined()
  })

  it('tries every removal and rejects with the error of the one that failed', async () => {
    const directory = await autosaveNamed(SESSION_START_FILE, OLDER, 'snapshot-200.json', HIGHEST)
    const error = new Error('the file cannot be removed')
    const remove = directory.removeFile.bind(directory)
    const attempts: string[] = []
    directory.removeFile = (path) => {
      attempts.push(path)
      return attempts.length === 1 ? Promise.reject(error) : remove(path)
    }

    await expect(new SnapshotStore(directory).releaseSpareCopies()).rejects.toBe(error)

    expect(attempts).toHaveLength(3)
    expect((await autosaveNamesOf(directory)).map(pathOf).sort()).toEqual(
      [attempts[0], pathOf(HIGHEST)].sort(),
    )
  })
})

describe('releaseSessionStart', () => {
  it('removes the session-start snapshot and nothing else', async () => {
    const directory = await autosaveNamed(SESSION_START_FILE, OLDER, HIGHEST, 'recovered-50.json')

    await new SnapshotStore(directory).releaseSessionStart()

    expect(await autosaveNamesOf(directory)).toEqual(['recovered-50.json', OLDER, HIGHEST])
  })

  it('resolves when there is no session-start snapshot', async () => {
    const directory = await autosaveNamed(HIGHEST)

    await expect(new SnapshotStore(directory).releaseSessionStart()).resolves.toBeUndefined()

    expect(await autosaveNamesOf(directory)).toEqual([HIGHEST])
  })
})

/** Files beside the highest snapshot that do not repeat it, so it is not spare. */
const NOT_REPEATED: [string, Uint8Array, Record<string, Uint8Array>][] = [
  ['the recovered copy has other bytes', BYTES, { [REPEAT]: Uint8Array.of(1, 2, 4) }],
  ['the recovered copy is longer', BYTES, { [REPEAT]: Uint8Array.of(1, 2, 3, 4) }],
  [
    'the recovered copy is empty, as the snapshot is',
    Uint8Array.of(),
    { [REPEAT]: Uint8Array.of() },
  ],
  ['the recovered copy has another time', BYTES, { [OTHER_TIME]: BYTES }],
]

describe('releaseSpareCopies and a snapshot that the recovered copy repeats', () => {
  it('removes the highest snapshot, which the recovered copy of its time holds', async () => {
    const directory = await autosaveHolding({
      [SESSION_START_FILE]: BYTES,
      [OLDER]: Uint8Array.of(9),
      [HIGHEST]: BYTES,
      [REPEAT]: BYTES,
    })

    await new SnapshotStore(directory).releaseSpareCopies()

    expect(await autosaveNamesOf(directory)).toEqual([REPEAT])
    expect(await directory.readFile(pathOf(REPEAT))).toEqual(BYTES)
  })

  it.each(NOT_REPEATED)('keeps the highest snapshot when %s', async (_case, snapshot, others) => {
    const directory = await autosaveHolding({ [OLDER]: BYTES, [HIGHEST]: snapshot, ...others })

    await new SnapshotStore(directory).releaseSpareCopies()

    expect(await autosaveNamesOf(directory)).toEqual([...Object.keys(others), HIGHEST])
  })

  it('keeps a repeated snapshot that this store wrote last', async () => {
    const directory = await autosaveHolding({})
    const store = new SnapshotStore(directory, { now: () => 300 })
    await store.writeSnapshot(PROJECT)
    const written = await directory.readFile(pathOf(HIGHEST))
    await directory.writeFile(pathOf(REPEAT), written ?? Uint8Array.of())

    await store.releaseSpareCopies()

    expect(await autosaveNamesOf(directory)).toEqual([REPEAT, HIGHEST])
  })

  it('keeps the snapshot and rejects when the recovered copy cannot be read', async () => {
    const directory = await autosaveHolding({
      [SESSION_START_FILE]: BYTES,
      [OLDER]: BYTES,
      [HIGHEST]: BYTES,
      [REPEAT]: BYTES,
    })
    const error = new Error('the file cannot be read')
    const read = directory.readFile.bind(directory)
    directory.readFile = (path) => (path === pathOf(REPEAT) ? Promise.reject(error) : read(path))

    await expect(new SnapshotStore(directory).releaseSpareCopies()).rejects.toBe(error)

    expect(await autosaveNamesOf(directory)).toEqual([REPEAT, HIGHEST])
    expect(await directory.readFile(SESSION_START_PATH)).toBeUndefined()
  })
})
