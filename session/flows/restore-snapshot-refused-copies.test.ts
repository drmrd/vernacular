import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BACKUP_DIRECTORY } from '../../storage/documents/document-store-test-kit'
import { AUTOSAVE_PATH, namesIn } from '../handle/handle-refused-snapshots-test-kit'
import { failSaves, rename, storedName } from '../handle/handle-test-kit'
import type { TestPorts } from '../handle/handle-test-kit'
import type { DocumentHandle } from '../handle/handle-types'
import { renameAndSave } from '../handle/recovery-copy-test-kit'
import {
  REFUSED_RESTORE,
  copyOf,
  keptCopies,
  onEachCopyWrite,
  openWithRoomFor,
} from './keep-stored-test-kit'
import { restoreSnapshot } from './restore-snapshot'
import { PROJECT_ID } from './restore-snapshot-test-kit'

const DURING_NAME = 'Edited while the copy was written'
const LATER_NAME = 'Edited after the refused restore'
const SESSION_START_PATH = `${AUTOSAVE_PATH}/session-start.json`
const FLUSH_FAILED = { ok: false, failure: { kind: 'flush-failed' } }

/** Free room, counted in plan files. */
const ONE_AND_A_HALF_PLAN_FILES = 1.5
const AMPLE_PLAN_FILES = 10

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

/** From now on each write of the session-start copy first runs `during`. */
function onEachReserveWrite(ports: TestPorts, during: () => void): void {
  const write = ports.root.writeFile.bind(ports.root)
  ports.root.writeFile = async (path, bytes) => {
    if (path === SESSION_START_PATH) during()
    return write(path, bytes)
  }
}

/** Every copy write renames the project, and from the second one on the plan file cannot be saved. */
function failAfterTheSecondCopy(ports: TestPorts, handle: DocumentHandle): Uint8Array[] {
  return onEachCopyWrite(ports, (write) => {
    rename(handle, `${DURING_NAME} ${write}`)
    if (write === 2) failSaves(ports.workspace)
  })
}

describe('a save of the open project during the copy of a restore that lacks room', () => {
  it.each([
    ['a save with no edit', (handle: DocumentHandle) => handle.save()],
    ['a saved edit', (handle: DocumentHandle) => renameAndSave(handle, DURING_NAME)],
  ])('leaves no copy behind, and the project goes on saving, after %s', async (_case, save) => {
    const { ports, handle } = await openWithRoomFor(ONE_AND_A_HALF_PLAN_FILES)
    onEachCopyWrite(ports, async (write) => {
      if (write === 1) await save(handle)
    })

    const result = await restoreSnapshot(handle)

    expect(result).toEqual(REFUSED_RESTORE)
    expect(await renameAndSave(handle, LATER_NAME)).toEqual({ ok: true })
    expect(await storedName(ports.workspace, PROJECT_ID)).toBe(LATER_NAME)
    expect(await keptCopies(ports)).toEqual([])
  })
})

describe('the copies of a restore whose open project cannot be saved in the end', () => {
  it('are all removed, the one of each of its runs', async () => {
    const { ports, handle } = await openWithRoomFor(AMPLE_PLAN_FILES)
    const writes = failAfterTheSecondCopy(ports, handle)

    const result = await restoreSnapshot(handle)

    expect(result).toEqual(FLUSH_FAILED)
    expect(writes).toHaveLength(2)
    expect(await keptCopies(ports)).toEqual([])
  })

  it('do not take along a copy of the same bytes that was there before', async () => {
    const { ports, handle, stored } = await openWithRoomFor(AMPLE_PLAN_FILES)
    const earlier = await copyOf(stored)
    await ports.root.writeFile(`${BACKUP_DIRECTORY}/${earlier.name}`, stored)
    onEachReserveWrite(ports, () => {
      rename(handle, DURING_NAME)
      failSaves(ports.workspace)
    })

    const result = await restoreSnapshot(handle)

    expect(result).toEqual(FLUSH_FAILED)
    expect(await keptCopies(ports)).toEqual([earlier])
  })

  it('stay when they cannot be removed, and the restore gives its failure all the same', async () => {
    const { ports, handle } = await openWithRoomFor(AMPLE_PLAN_FILES)
    const remove = ports.root.removeFile.bind(ports.root)
    ports.root.removeFile = async (path) => {
      if (path.includes('.house-backups/')) throw new Error('the backups cannot be removed')
      return remove(path)
    }
    failAfterTheSecondCopy(ports, handle)

    const result = await restoreSnapshot(handle)

    expect(result).toEqual(FLUSH_FAILED)
    expect(await keptCopies(ports)).toHaveLength(2)
    expect(await namesIn(ports.root, AUTOSAVE_PATH)).not.toContain('session-start.json')
  })

  it('are each tried, when the removal of one of them fails', async () => {
    const { ports, handle } = await openWithRoomFor(AMPLE_PLAN_FILES)
    const removalError = new Error('the first backup cannot be removed')
    const remove = ports.root.removeFile.bind(ports.root)
    let backupRemovals = 0
    ports.root.removeFile = async (path) => {
      if (path.includes('.house-backups/') && ++backupRemovals === 1) throw removalError
      return remove(path)
    }
    failAfterTheSecondCopy(ports, handle)

    const result = await restoreSnapshot(handle)

    expect(result).toEqual(FLUSH_FAILED)
    expect(await keptCopies(ports)).toHaveLength(1)
    expect(vi.mocked(console.error).mock.calls.flat()).toContain(removalError)
  })
})
