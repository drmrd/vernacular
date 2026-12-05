// @vitest-environment node
// Pure storage logic; node aligns TextEncoder/Uint8Array realms with serialization.
import { describe, expect, it } from 'vitest'
import { createEmptyProject } from '../../core'
import { bytesOf } from '../../tests/fixtures/projects/versions/fixture-documents'
import { AUTOSAVE_DIRECTORY, holding } from './snapshot-set-aside-test-kit'
import { SnapshotStore } from './snapshot-store'

const RECOVERED_COPY_TIME = 1000
const NEWER_ROLLING_SNAPSHOT_TIME = 2000

const projectBytes = bytesOf(
  createEmptyProject({ name: 'A', units: 'imperial', period: 'modern', appVersion: '0.0.0' }),
)

describe('SnapshotStore restorable copy time', () => {
  it('gives the time of the recovered copy that restore brings back, even when a rolling snapshot is newer', async () => {
    const directory = await holding({
      [`${AUTOSAVE_DIRECTORY}/recovered-${RECOVERED_COPY_TIME}.json`]: projectBytes,
      [`${AUTOSAVE_DIRECTORY}/snapshot-${NEWER_ROLLING_SNAPSHOT_TIME}.json`]: projectBytes,
    })

    expect(await new SnapshotStore(directory).restorableCopyTime()).toBe(RECOVERED_COPY_TIME)
  })
})
