// @vitest-environment node
// Pure storage logic; node aligns TextEncoder/Uint8Array realms with serialization.
import { describe, expect, it } from 'vitest'
import { createEmptyProject } from '../../core'
import { bytesOf } from '../../tests/fixtures/projects/versions/fixture-documents'
import { AUTOSAVE_DIRECTORY, holding } from './snapshot-set-aside-test-kit'
import { SnapshotStore, snapshotTimestampOf } from './snapshot-store'

const realBytes = bytesOf(
  createEmptyProject({ name: 'Real', units: 'imperial', period: 'modern', appVersion: '0.0.0' }),
)

describe('the name of a rolling snapshot', () => {
  it('gives the number in a name of decimal digits', () => {
    expect(snapshotTimestampOf('snapshot-1764000000000.json')).toBe(1764000000000)
  })

  it.each(['snapshot-.json', 'snapshot-0x1F.json', 'snapshot-1e3.json', 'snapshot- 12.json'])(
    'gives no number for %s, whose middle is not only decimal digits',
    (name) => {
      expect(snapshotTimestampOf(name)).toBeUndefined()
    },
  )

  it('does not offer a recovery when the only snapshot name has no decimal digits', async () => {
    const directory = await holding({ [`${AUTOSAVE_DIRECTORY}/snapshot-abc.json`]: realBytes })

    expect(await new SnapshotStore(directory).isRecoverable()).toBe(false)
  })
})
