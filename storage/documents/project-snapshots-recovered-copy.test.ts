// @vitest-environment node
// Pure storage logic; node aligns TextEncoder/Uint8Array realms with serialization.
import { describe, expect, it } from 'vitest'
import { currentBytes, soundProject } from '../../tests/storage/conformance/conformance-documents'
import { InMemoryDirectory } from '../fs/in-memory-directory'
import { holding } from '../snapshots/snapshot-set-aside-test-kit'
import { createProjectSnapshots } from './project-snapshots'

const AUTOSAVE_DIRECTORY = '.house-autosave'
const RECOVERED_COPY_TIME = 1000
const NEWER_ROLLING_SNAPSHOT_TIME = 2000

async function recoveredCountIn(directory: InMemoryDirectory): Promise<number> {
  const names = await directory.list(AUTOSAVE_DIRECTORY)
  return names.filter((name) => name.startsWith('recovered-')).length
}

describe('createProjectSnapshots(...) recovered copy', () => {
  it('the project snapshots set the recovered copy aside and remove it through the store', async () => {
    const directory = new InMemoryDirectory()
    const snapshots = createProjectSnapshots(directory)
    await snapshots.writeSnapshot(soundProject())

    await snapshots.setAsideRecoveredCopy()
    const afterSetAside = await recoveredCountIn(directory)
    await snapshots.removeRecoveredCopy()

    expect(afterSetAside).toBe(1)
    expect(await recoveredCountIn(directory)).toBe(0)
  })

  it('the project snapshots give the time of the copy that restore brings back, not the newest', async () => {
    const directory = await holding({
      [`${AUTOSAVE_DIRECTORY}/recovered-${RECOVERED_COPY_TIME}.json`]: currentBytes(),
      [`${AUTOSAVE_DIRECTORY}/snapshot-${NEWER_ROLLING_SNAPSHOT_TIME}.json`]: currentBytes(),
    })

    expect(await createProjectSnapshots(directory).restorableCopyTime()).toBe(RECOVERED_COPY_TIME)
  })
})
