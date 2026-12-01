// @vitest-environment node
// Pure storage logic; node aligns TextEncoder/Uint8Array realms with serialization.
import { describe, expect, it } from 'vitest'
import { createEmptyProject } from '../../core'
import { versionFixtureBytes } from '../../tests/fixtures/projects/versions'
import { bytesOf } from '../../tests/fixtures/projects/versions/fixture-documents'
import {
  BackupRefusingDirectory,
  ChangeLoggingDirectory,
  DISK_FULL_MESSAGE,
} from '../documents/document-store-test-kit'
import type { InMemoryDirectory } from '../fs/in-memory-directory'
import { AUTOSAVE_DIRECTORY, holding } from './snapshot-set-aside-test-kit'
import { SnapshotStore } from './snapshot-store'

const OLDEST_FIXTURE_VERSION = 8
const earlierCopy = versionFixtureBytes(OLDEST_FIXTURE_VERSION)
const projectBytes = bytesOf(
  createEmptyProject({ name: 'B', units: 'imperial', period: 'modern', appVersion: '0.0.0' }),
)
const notes = new TextEncoder().encode('notes the store does not own')

function autosavePath(name: string): string {
  return `${AUTOSAVE_DIRECTORY}/${name}`
}

async function autosaveNames(directory: InMemoryDirectory): Promise<string[]> {
  return (await directory.list(AUTOSAVE_DIRECTORY)).sort()
}

/** A recovered copy at 5 beside rolling snapshots older, as old as, and newer than it. */
function offeredCopyBesideRollingSnapshots(): Promise<InMemoryDirectory> {
  return holding({
    [autosavePath('recovered-5.json')]: projectBytes,
    [autosavePath('snapshot-3.json')]: projectBytes,
    [autosavePath('snapshot-5.json')]: projectBytes,
    [autosavePath('snapshot-8.json')]: projectBytes,
    [autosavePath('session-start.json')]: projectBytes,
    [autosavePath('notes.txt')]: notes,
  })
}

describe('SnapshotStore discard of the recovered copy', () => {
  it('removes the offered copy, the session start, and the rolling snapshots not newer than it', async () => {
    const directory = await offeredCopyBesideRollingSnapshots()

    await new SnapshotStore(directory).discardRecoveredCopy()

    expect(await autosaveNames(directory)).toEqual(['notes.txt', 'snapshot-8.json'])
  })

  it('with no recovered copy prunes every snapshot', async () => {
    const directory = await holding({
      [autosavePath('snapshot-2.json')]: projectBytes,
      [autosavePath('session-start.json')]: projectBytes,
      [autosavePath('notes.txt')]: notes,
    })

    await new SnapshotStore(directory).discardRecoveredCopy()

    expect(await autosaveNames(directory)).toEqual(['notes.txt'])
  })

  it('keeps every copy and snapshot when the earlier recovered copy cannot move to the backups', async () => {
    const directory = await holding({
      [autosavePath('recovered-1.json')]: earlierCopy,
      [autosavePath('recovered-5.json')]: projectBytes,
      [autosavePath('snapshot-5.json')]: projectBytes,
    })
    const store = new SnapshotStore(new BackupRefusingDirectory(directory))

    await expect(store.discardRecoveredCopy()).rejects.toThrow(DISK_FULL_MESSAGE)

    expect(await autosaveNames(directory)).toEqual([
      'recovered-1.json',
      'recovered-5.json',
      'snapshot-5.json',
    ])
  })

  it('removes the offered copy before it removes any rolling snapshot', async () => {
    const logged = new ChangeLoggingDirectory(await offeredCopyBesideRollingSnapshots())

    await new SnapshotStore(logged).discardRecoveredCopy()

    const copyRemoval = logged.calls.indexOf(`remove ${autosavePath('recovered-5.json')}`)
    const firstSnapshotRemoval = logged.calls.findIndex((call) =>
      call.startsWith(`remove ${autosavePath('snapshot-')}`),
    )
    expect(copyRemoval).toBeGreaterThanOrEqual(0)
    expect(firstSnapshotRemoval).toBeGreaterThan(copyRemoval)
  })
})
