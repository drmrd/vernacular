// @vitest-environment node
// Pure storage logic; node aligns TextEncoder/Uint8Array realms with serialization.
import { describe, expect, it } from 'vitest'
import { createEmptyProject } from '../../core'
import { bytesOf } from '../../tests/fixtures/projects/versions/fixture-documents'
import { AUTOSAVE_DIRECTORY, holding } from './snapshot-set-aside-test-kit'
import { SnapshotStore } from './snapshot-store'

const EARLIER_TIME = 1000
const LATER_TIME = 2000

const projectBytes = bytesOf(
  createEmptyProject({ name: 'A', units: 'imperial', period: 'modern', appVersion: '0.0.0' }),
)

describe('SnapshotStore newest snapshot time', () => {
  it('gives the time of the recovered copy when it is newer than the newest rolling snapshot', async () => {
    const directory = await holding({
      [`${AUTOSAVE_DIRECTORY}/snapshot-${EARLIER_TIME}.json`]: projectBytes,
      [`${AUTOSAVE_DIRECTORY}/recovered-${LATER_TIME}.json`]: projectBytes,
    })

    expect(await new SnapshotStore(directory).newestSnapshotTime()).toBe(LATER_TIME)
  })

  it('gives the time of the newest rolling snapshot when it is newer than the recovered copy', async () => {
    const directory = await holding({
      [`${AUTOSAVE_DIRECTORY}/snapshot-${LATER_TIME}.json`]: projectBytes,
      [`${AUTOSAVE_DIRECTORY}/recovered-${EARLIER_TIME}.json`]: projectBytes,
    })

    expect(await new SnapshotStore(directory).newestSnapshotTime()).toBe(LATER_TIME)
  })
})
