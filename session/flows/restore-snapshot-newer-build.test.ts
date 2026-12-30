import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HIGHER_REVISION } from '../../tests/fixtures/projects/versions/fixture-documents'
import {
  documentOfHigherRevision,
  soundSecondFile,
} from '../../tests/storage/conformance/conformance-documents'
import { noticesOf } from '../handle/handle-refused-snapshots-test-kit'
import { handleOf } from '../handle/handle-test-kit'
import type { DocumentHandle } from '../handle/handle-types'
import { SNAPSHOT_PATH } from './recovery-copies-test-kit'
import { restoreSnapshot } from './restore-snapshot'
import { PROJECT_ID, RECOVERED_NAME, openStored } from './restore-snapshot-test-kit'

/** The handle after a restore of `snapshot`, the only recovery file of a sound stored project. */
async function restoredFrom(snapshot: Uint8Array): Promise<DocumentHandle> {
  const { ports, handle } = await openStored()
  await ports.root.writeFile(`${PROJECT_ID}/${SNAPSHOT_PATH}`, snapshot)
  return handleOf(await restoreSnapshot(handle))
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('a restore of a snapshot', () => {
  it('tells once on the new handle that a newer version saved the snapshot', async () => {
    const restored = await restoredFrom(documentOfHigherRevision())

    expect(restored.session.getProject().meta.schemaRevision).toBe(HIGHER_REVISION)
    const notices = noticesOf(restored)
    await restored.save()
    expect(notices).toEqual(['saved-by-newer-build'])
  })

  it('raises no notice for a snapshot of this build', async () => {
    const restored = await restoredFrom(soundSecondFile(RECOVERED_NAME))

    expect(restored.session.getProject().meta.name).toBe(RECOVERED_NAME)
    expect(noticesOf(restored)).toEqual([])
  })
})
