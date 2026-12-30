// @vitest-environment node
// Pure storage logic; node aligns TextEncoder/Uint8Array realms with serialization.
import { describe, expect, it } from 'vitest'
import { createEmptyProject } from '../../core'
import type { InMemoryDirectory } from '../fs/in-memory-directory'
import { holding } from './snapshot-set-aside-test-kit'
import { AUTOSAVE_DIRECTORY, SESSION_START_FILE, SnapshotStore } from './snapshot-store'

const TIME = 200
const SESSION_START_PATH = `${AUTOSAVE_DIRECTORY}/${SESSION_START_FILE}`
const ROLLING_PATH = `${AUTOSAVE_DIRECTORY}/snapshot-${TIME}.json`
const OLDER_ROLLING_PATH = `${AUTOSAVE_DIRECTORY}/snapshot-100.json`
const FOREIGN_PATH = `${AUTOSAVE_DIRECTORY}/notes.txt`
const SESSION_START_BYTES = Uint8Array.of(1, 2, 3)
const OLDER_ROLLING_BYTES = Uint8Array.of(4, 5, 6)
const FOREIGN_BYTES = Uint8Array.of(7, 8, 9)

const PROJECT = createEmptyProject({
  name: 'Snap',
  units: 'imperial',
  period: 'modern',
  appVersion: '0.0.0',
})

function writeSnapshotTo(directory: InMemoryDirectory): Promise<void> {
  return new SnapshotStore(directory, { now: () => TIME }).writeSnapshot(PROJECT)
}

/**
 * From now on a write to `refusedPath` rejects with `error`. `attempts` holds the path of every
 * write that was tried.
 */
function refuseWritesTo(directory: InMemoryDirectory, refusedPath: string) {
  const error = new Error('the file cannot be written')
  const attempts: string[] = []
  const write = directory.writeFile.bind(directory)
  directory.writeFile = (path, bytes) => {
    attempts.push(path)
    return path === refusedPath ? Promise.reject(error) : write(path, bytes)
  }
  return { error, attempts }
}

describe('a snapshot write that fails', () => {
  it('leaves an empty directory empty', async () => {
    const directory = await holding({})
    const { error } = refuseWritesTo(directory, ROLLING_PATH)

    await expect(writeSnapshotTo(directory)).rejects.toBe(error)

    expect(await directory.list(AUTOSAVE_DIRECTORY)).toEqual([])
  })

  it('keeps an older rolling snapshot that has no session-start snapshot beside it', async () => {
    const directory = await holding({ [OLDER_ROLLING_PATH]: OLDER_ROLLING_BYTES })
    const { error } = refuseWritesTo(directory, ROLLING_PATH)

    await expect(writeSnapshotTo(directory)).rejects.toBe(error)

    expect(await directory.list(AUTOSAVE_DIRECTORY)).toEqual(['snapshot-100.json'])
    expect(await directory.readFile(OLDER_ROLLING_PATH)).toEqual(OLDER_ROLLING_BYTES)
  })

  it('keeps the session-start snapshot and the rolling snapshot of earlier writes', async () => {
    const directory = await holding({
      [SESSION_START_PATH]: SESSION_START_BYTES,
      [OLDER_ROLLING_PATH]: OLDER_ROLLING_BYTES,
    })
    const { error } = refuseWritesTo(directory, ROLLING_PATH)

    await expect(writeSnapshotTo(directory)).rejects.toBe(error)

    expect(new Set(await directory.list(AUTOSAVE_DIRECTORY))).toEqual(
      new Set([SESSION_START_FILE, 'snapshot-100.json']),
    )
    expect(await directory.readFile(SESSION_START_PATH)).toEqual(SESSION_START_BYTES)
    expect(await directory.readFile(OLDER_ROLLING_PATH)).toEqual(OLDER_ROLLING_BYTES)
  })

  it('tries no rolling snapshot when the session-start snapshot cannot be written', async () => {
    const directory = await holding({})
    const { error, attempts } = refuseWritesTo(directory, SESSION_START_PATH)

    await expect(writeSnapshotTo(directory)).rejects.toBe(error)

    expect(attempts).toEqual([SESSION_START_PATH])
  })

  it('gives the error of the write when the new session-start snapshot cannot be removed', async () => {
    const directory = await holding({})
    const { error } = refuseWritesTo(directory, ROLLING_PATH)
    const removals: string[] = []
    directory.removeFile = (path) => {
      removals.push(path)
      return Promise.reject(new Error('the file cannot be removed'))
    }

    await expect(writeSnapshotTo(directory)).rejects.toBe(error)

    expect(removals).toEqual([SESSION_START_PATH])
  })

  it('leaves a foreign file in the directory', async () => {
    const directory = await holding({ [FOREIGN_PATH]: FOREIGN_BYTES })
    const { error } = refuseWritesTo(directory, ROLLING_PATH)

    await expect(writeSnapshotTo(directory)).rejects.toBe(error)

    expect(await directory.list(AUTOSAVE_DIRECTORY)).toEqual(['notes.txt'])
    expect(await directory.readFile(FOREIGN_PATH)).toEqual(FOREIGN_BYTES)
  })
})
