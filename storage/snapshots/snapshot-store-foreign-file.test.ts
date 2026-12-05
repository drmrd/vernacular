// @vitest-environment node
// Pure storage logic; node aligns TextEncoder/Uint8Array realms with serialization.
import { describe, expect, it } from 'vitest'
import { createEmptyProject } from '../../core'
import { bytesOf } from '../../tests/fixtures/projects/versions/fixture-documents'
import { AUTOSAVE_DIRECTORY, holding } from './snapshot-set-aside-test-kit'
import { SnapshotStore } from './snapshot-store'

const FOREIGN_TIME = 123
const FOREIGN_PATH = `${AUTOSAVE_DIRECTORY}/snapshot-${FOREIGN_TIME}.txt`
const FOREIGN_BYTES = Uint8Array.of(9, 8, 7)

const realBytes = bytesOf(
  createEmptyProject({ name: 'Real', units: 'imperial', period: 'modern', appVersion: '0.0.0' }),
)

describe('SnapshotStore with a foreign file named like a rolling snapshot', () => {
  it('does not report a foreign file as a rolling snapshot', async () => {
    const directory = await holding({ [FOREIGN_PATH]: FOREIGN_BYTES })
    const store = new SnapshotStore(directory)

    expect(await store.isRecoverable()).toBe(false)
    expect(await store.newestSnapshotTime()).toBeUndefined()
    expect(await store.restore()).toBeUndefined()
  })

  it('leaves a foreign file alone and does not count it toward the snapshot limit', async () => {
    const directory = await holding({
      [`${AUTOSAVE_DIRECTORY}/snapshot-1.json`]: realBytes,
      [`${AUTOSAVE_DIRECTORY}/snapshot-2.json`]: realBytes,
      [FOREIGN_PATH]: FOREIGN_BYTES,
    })
    const store = new SnapshotStore(directory, { maxSnapshots: 2, now: () => 200 })

    await store.writeSnapshot(
      createEmptyProject({
        name: 'New',
        units: 'imperial',
        period: 'modern',
        appVersion: '0.0.0',
      }),
    )

    expect(new Set(await directory.list(AUTOSAVE_DIRECTORY))).toEqual(
      new Set([
        'session-start.json',
        'snapshot-2.json',
        'snapshot-200.json',
        `snapshot-${FOREIGN_TIME}.txt`,
      ]),
    )
    expect(await directory.readFile(FOREIGN_PATH)).toEqual(FOREIGN_BYTES)
  })

  it('leaves a foreign file alone when the offered recovered copy is discarded', async () => {
    const directory = await holding({
      [`${AUTOSAVE_DIRECTORY}/recovered-5.json`]: realBytes,
      [`${AUTOSAVE_DIRECTORY}/snapshot-3.json`]: realBytes,
      [`${AUTOSAVE_DIRECTORY}/snapshot-8.json`]: realBytes,
      [`${AUTOSAVE_DIRECTORY}/session-start.json`]: realBytes,
      [FOREIGN_PATH]: FOREIGN_BYTES,
    })

    await new SnapshotStore(directory).discardRecoveredCopy()

    expect(new Set(await directory.list(AUTOSAVE_DIRECTORY))).toEqual(
      new Set(['snapshot-8.json', `snapshot-${FOREIGN_TIME}.txt`]),
    )
    expect(await directory.readFile(FOREIGN_PATH)).toEqual(FOREIGN_BYTES)
  })
})
