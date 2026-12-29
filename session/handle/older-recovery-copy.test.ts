import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { failSnapshotWrites } from './failed-snapshot-test-kit'
import {
  AUTOSAVE_PATH,
  PROJECT_ID,
  namesIn,
  openProject,
} from './handle-refused-snapshots-test-kit'
import { createTestPorts, failSaves, rename, storedName } from './handle-test-kit'
import type { TestPorts } from './handle-test-kit'
import type { DocumentHandle } from './handle-types'
import { openStored } from './recovery-copy-test-kit'

const OLDER_NAME = 'State at five'
const NEWER_NAME = 'State at ten'
const FIVE_O_CLOCK = new Date('2026-03-02T05:00:00Z')

/** The time of the clock at the second save, for each way the clock can have moved. */
const CLOCKS: [string, Date][] = [
  ['ran on', new Date('2026-03-02T10:00:00Z')],
  ['was set back', new Date('2026-03-02T01:00:00Z')],
]

/** Renames the project and saves it; gives the outcome of the save. */
function renameAndSave(handle: DocumentHandle, name: string) {
  rename(handle, name)
  return handle.save()
}

/** A save that fails after its snapshot was written; the store works again afterwards. */
async function failOneSave(ports: TestPorts, handle: DocumentHandle) {
  const realSave = ports.workspace.save.bind(ports.workspace)
  failSaves(ports.workspace)
  const outcome = await renameAndSave(handle, OLDER_NAME)
  ports.workspace.save = realSave
  return { saved: outcome.ok, files: (await namesIn(ports.root, AUTOSAVE_PATH)).length }
}

/** What the next start of the app finds of the project. */
async function nextStart(ports: TestPorts) {
  const reload = createTestPorts({ root: ports.root, durable: true })
  const handle = await openProject(reload)
  return {
    offered: await handle.snapshots.hasRestorableCopy(),
    stored: await storedName(reload.workspace, PROJECT_ID),
  }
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

describe('a save that works without a recovery copy, after a save that failed', () => {
  it.each(CLOCKS)(
    'leaves no older copy to offer at the next start when the clock %s',
    async (_clock, secondSaveAt) => {
      vi.setSystemTime(FIVE_O_CLOCK)
      const { ports, handle } = await openStored()
      const failed = await failOneSave(ports, handle)
      failSnapshotWrites(ports)
      vi.setSystemTime(secondSaveAt)

      const saved = await renameAndSave(handle, NEWER_NAME)
      const closed = await handle.close()
      const left = await namesIn(ports.root, AUTOSAVE_PATH)

      expect(failed).toEqual({ saved: false, files: 2 })
      expect({ saved, closed, left, next: await nextStart(ports) }).toEqual({
        saved: { ok: true },
        closed: { ok: true },
        left: [],
        next: { offered: false, stored: NEWER_NAME },
      })
    },
  )
})
