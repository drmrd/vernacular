// @vitest-environment node
// Pure storage logic; node aligns TextEncoder/Uint8Array realms with serialization.
import { createHash } from 'node:crypto'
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
import { AUTOSAVE_DIRECTORY, BACKUP_DIRECTORY, holding } from './snapshot-set-aside-test-kit'
import { SnapshotStore } from './snapshot-store'

const OLDEST_FIXTURE_VERSION = 8
const EARLIER_PATH = `${AUTOSAVE_DIRECTORY}/recovered-1.json`
const NEWER_SNAPSHOT_PATH = `${AUTOSAVE_DIRECTORY}/snapshot-5.json`
const NEWER_COPY_PATH = `${AUTOSAVE_DIRECTORY}/recovered-5.json`

function earlierBackupPathOf(version: number, bytes: Uint8Array): string {
  const digest = createHash('sha256').update(bytes).digest('hex')
  return `${BACKUP_DIRECTORY}/earlier-recovered-copy-v${version}-${digest}.json`
}

const earlierCopy = versionFixtureBytes(OLDEST_FIXTURE_VERSION)
const newerCrashCopy = bytesOf(
  createEmptyProject({ name: 'B', units: 'imperial', period: 'modern', appVersion: '0.0.0' }),
)

/** An autosave directory left by a second crash before the first recovery prompt was answered. */
function afterTwoCrashes(): Promise<InMemoryDirectory> {
  return holding({ [EARLIER_PATH]: earlierCopy, [NEWER_SNAPSHOT_PATH]: newerCrashCopy })
}

describe('SnapshotStore earlier recovered copy', () => {
  it('moves an older recovered copy to the backups when a newer crash copy is set aside', async () => {
    const directory = await afterTwoCrashes()

    await new SnapshotStore(directory).setAsideRecoveredCopy()

    expect(await directory.readFile(NEWER_COPY_PATH)).toEqual(newerCrashCopy)
    expect(await directory.readFile(EARLIER_PATH)).toBeUndefined()
    expect(
      await directory.readFile(earlierBackupPathOf(OLDEST_FIXTURE_VERSION, earlierCopy)),
    ).toEqual(earlierCopy)
  })

  it('a fault while the older copy moves keeps both recovered copies', async () => {
    const directory = await afterTwoCrashes()
    const store = new SnapshotStore(new BackupRefusingDirectory(directory))

    await expect(store.setAsideRecoveredCopy()).rejects.toThrow(DISK_FULL_MESSAGE)

    expect(await directory.readFile(EARLIER_PATH)).toEqual(earlierCopy)
    expect(await directory.readFile(NEWER_COPY_PATH)).toEqual(newerCrashCopy)
    expect((await store.restore())?.meta.name).toBe('B')
  })
})

/** The autosave directory after a set aside whose move of the older copy failed. */
async function afterAFailedSetAside(): Promise<InMemoryDirectory> {
  const directory = await afterTwoCrashes()
  await expect(
    new SnapshotStore(new BackupRefusingDirectory(directory)).setAsideRecoveredCopy(),
  ).rejects.toThrow(DISK_FULL_MESSAGE)
  return directory
}

async function recoveredCopyNames(directory: InMemoryDirectory): Promise<string[]> {
  const names = await directory.list(AUTOSAVE_DIRECTORY)
  return names.filter((name) => name.startsWith('recovered-')).sort()
}

describe('SnapshotStore older recovered copy after a failed set aside', () => {
  it('a removal while the backups still fail keeps the older copy', async () => {
    const directory = await afterAFailedSetAside()
    const store = new SnapshotStore(new BackupRefusingDirectory(directory))

    // Whether the removal rejects is not what this pins; only that the older copy stays.
    await store.removeRecoveredCopy().catch(() => undefined)

    expect(await directory.readFile(EARLIER_PATH)).toEqual(earlierCopy)
  })

  it('a later set aside with working backups moves the older copy and leaves only the newer one', async () => {
    const directory = await afterAFailedSetAside()

    await new SnapshotStore(directory).setAsideRecoveredCopy()

    expect(
      await directory.readFile(earlierBackupPathOf(OLDEST_FIXTURE_VERSION, earlierCopy)),
    ).toEqual(earlierCopy)
    expect(await recoveredCopyNames(directory)).toEqual(['recovered-5.json'])
    expect(await directory.readFile(NEWER_COPY_PATH)).toEqual(newerCrashCopy)
  })

  it('a removal with working backups writes the older copy to the backups before it removes it', async () => {
    const directory = await afterAFailedSetAside()
    const logged = new ChangeLoggingDirectory(directory)
    const backupPath = earlierBackupPathOf(OLDEST_FIXTURE_VERSION, earlierCopy)

    await new SnapshotStore(logged).removeRecoveredCopy()

    expect(await directory.readFile(backupPath)).toEqual(earlierCopy)
    expect(await directory.readFile(EARLIER_PATH)).toBeUndefined()
    const backupWrite = logged.calls.indexOf(`write ${backupPath}`)
    expect(backupWrite).toBeGreaterThanOrEqual(0)
    expect(backupWrite).toBeLessThan(logged.calls.indexOf(`remove ${EARLIER_PATH}`))
  })
})

const HIGHER_COPY_PATH = `${AUTOSAVE_DIRECTORY}/recovered-300.json`
const LOWER_SNAPSHOT_PATH = `${AUTOSAVE_DIRECTORY}/snapshot-200.json`
const LOWER_COPY_PATH = `${AUTOSAVE_DIRECTORY}/recovered-200.json`

/** A second crash whose snapshot has a lower timestamp than the unanswered recovered copy. */
function afterACrashWithALowerTimestamp(): Promise<InMemoryDirectory> {
  return holding({ [HIGHER_COPY_PATH]: earlierCopy, [LOWER_SNAPSHOT_PATH]: newerCrashCopy })
}

describe('SnapshotStore recovered copy with a higher timestamp than the crash copy', () => {
  it('moves it to the backups and sets the crash copy aside', async () => {
    const directory = await afterACrashWithALowerTimestamp()
    const store = new SnapshotStore(directory)

    await store.setAsideRecoveredCopy()

    expect(await recoveredCopyNames(directory)).toEqual(['recovered-200.json'])
    expect(await directory.readFile(LOWER_COPY_PATH)).toEqual(newerCrashCopy)
    expect(
      await directory.readFile(earlierBackupPathOf(OLDEST_FIXTURE_VERSION, earlierCopy)),
    ).toEqual(earlierCopy)
    await store.prune()
    expect((await store.restore())?.meta.name).toBe('B')
  })

  it('keeps every copy while the backups fail, and a later set aside moves it', async () => {
    const directory = await afterACrashWithALowerTimestamp()
    const refusing = new SnapshotStore(new BackupRefusingDirectory(directory))

    await expect(refusing.setAsideRecoveredCopy()).rejects.toThrow(DISK_FULL_MESSAGE)

    expect(await directory.readFile(LOWER_COPY_PATH)).toEqual(newerCrashCopy)
    expect(await directory.readFile(HIGHER_COPY_PATH)).toEqual(earlierCopy)
    expect(await directory.readFile(LOWER_SNAPSHOT_PATH)).toEqual(newerCrashCopy)

    await new SnapshotStore(directory).setAsideRecoveredCopy()

    expect(await recoveredCopyNames(directory)).toEqual(['recovered-200.json'])
    expect(
      await directory.readFile(earlierBackupPathOf(OLDEST_FIXTURE_VERSION, earlierCopy)),
    ).toEqual(earlierCopy)
  })
})
