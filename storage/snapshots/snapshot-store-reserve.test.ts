// @vitest-environment node
// Pure storage logic; node aligns TextEncoder/Uint8Array realms with serialization.
import { describe, expect, it } from 'vitest'
import { createEmptyProject } from '../../core'
import type { InMemoryDirectory } from '../fs/in-memory-directory'
import { AUTOSAVE_DIRECTORY, holding } from './snapshot-set-aside-test-kit'
import { SESSION_START_FILE, SnapshotStore } from './snapshot-store'

const SESSION_START_PATH = `${AUTOSAVE_DIRECTORY}/${SESSION_START_FILE}`
const OTHER_FILES = ['notes.txt', 'recovered-50.json', 'snapshot-100.json', 'snapshot-300.json']

const PROJECT = createEmptyProject({
  name: 'Snap',
  units: 'imperial',
  period: 'modern',
  appVersion: '0.0.0',
})

/** A directory whose autosave folder holds the other files and, when given, a session-start. */
function autosaveWith(sessionStart?: Uint8Array): Promise<InMemoryDirectory> {
  const files: Record<string, Uint8Array> = Object.fromEntries(
    OTHER_FILES.map((name, index) => [`${AUTOSAVE_DIRECTORY}/${name}`, Uint8Array.of(index)]),
  )
  if (sessionStart !== undefined) files[SESSION_START_PATH] = sessionStart
  return holding(files)
}

/** Every file of the autosave folder, with its bytes. */
async function autosaveOf(directory: InMemoryDirectory) {
  const names = (await directory.list(AUTOSAVE_DIRECTORY)).sort()
  return Promise.all(
    names.map(async (name) => ({
      name,
      bytes: await directory.readFile(`${AUTOSAVE_DIRECTORY}/${name}`),
    })),
  )
}

/** The session-start snapshot that the first write of a snapshot of the project makes. */
async function encodedSessionStart(): Promise<Uint8Array | undefined> {
  const directory = await holding({})
  await new SnapshotStore(directory).writeSnapshot(PROJECT)
  return directory.readFile(SESSION_START_PATH)
}

describe('reserveSessionStart', () => {
  it.each([
    ['there is no session-start snapshot', undefined],
    ['the session-start snapshot is empty', new Uint8Array()],
  ])('writes the project under that name when %s', async (_case, sessionStart) => {
    const directory = await autosaveWith(sessionStart)
    const others = await autosaveOf(await autosaveWith())
    const store = new SnapshotStore(directory)

    await expect(store.reserveSessionStart(PROJECT)).resolves.toBe(true)

    expect(await directory.readFile(SESSION_START_PATH)).toEqual(await encodedSessionStart())
    expect((await autosaveOf(directory)).filter(({ name }) => name !== SESSION_START_FILE)).toEqual(
      others,
    )
    await store.releaseSessionStart()
    expect(await autosaveOf(directory)).toEqual(others)
  })

  it('leaves a session-start snapshot that has bytes, and every other file', async () => {
    const directory = await autosaveWith(Uint8Array.of(7, 8, 9))
    const before = await autosaveOf(directory)

    await expect(new SnapshotStore(directory).reserveSessionStart(PROJECT)).resolves.toBe(false)

    expect(await autosaveOf(directory)).toEqual(before)
  })

  it('rejects with the error of the directory when the write fails', async () => {
    const directory = await autosaveWith()
    const error = new Error('the storage is full')
    directory.writeFile = () => Promise.reject(error)

    await expect(new SnapshotStore(directory).reserveSessionStart(PROJECT)).rejects.toBe(error)
  })
})
