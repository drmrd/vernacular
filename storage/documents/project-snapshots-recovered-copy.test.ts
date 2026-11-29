// @vitest-environment node
// Pure storage logic; node aligns TextEncoder/Uint8Array realms with serialization.
import { describe, expect, it } from 'vitest'
import { soundProject } from '../../tests/storage/conformance/conformance-documents'
import { InMemoryDirectory } from '../fs/in-memory-directory'
import { createProjectSnapshots } from './project-snapshots'

const AUTOSAVE_DIRECTORY = '.house-autosave'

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
})
