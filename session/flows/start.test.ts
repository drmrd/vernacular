import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isValidProjectId } from '../../storage'
import { soundProject } from '../../tests/storage/conformance/conformance-documents'
import { IN_FOLDER, IN_WORKSPACE, failureOf } from '../handle/handle-test-kit'
import type { TestPorts } from '../handle/handle-test-kit'
import { storeTwoReadableFiles } from '../handle/second-file-test-kit'
import {
  NEW_PROJECT_ID_PATTERN,
  folderRecord,
  idsOf,
  placeSound,
  rebuildPorts,
  soundDocumentOf,
  soundRecordOf,
} from '../projects/rebuild-test-kit'
import { startProject } from './start'

const FOLDER_ID = 'in-a-folder'

/** Times of the recovery snapshots of two never-saved projects, in milliseconds. */
const OLDER_SNAPSHOT_TIME = 1000
const NEWER_SNAPSHOT_TIME = 2000

/** Times of use, from the oldest to the latest. */
const LONG_AGO = '2026-09-01T10:00:00.000Z'
const EARLIER_USE = '2026-10-10T10:00:00.000Z'
const LATEST_USE = '2026-10-20T10:00:00.000Z'
const LATEST_USE_TIME = Date.parse(LATEST_USE)

const NEVER_SAVED_ID = 'never-saved'

/** What the caller of the start gives to build a project that is not stored yet. */
const create = () => soundProject()

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
})

/** Ports whose store holds a sound project under each id and whose index holds a record of each. */
async function portsWithRecords(uses: Readonly<Record<string, string>>): Promise<TestPorts> {
  const ports = rebuildPorts()
  await placeSound(ports, Object.keys(uses))
  for (const [id, lastUsedAt] of Object.entries(uses)) {
    await ports.index.put(soundRecordOf(id, { lastUsedAt }))
  }
  return ports
}

/** Writes a rolling snapshot of the project `id`, which has no record, as file `name`. */
async function writeNeverSaved(ports: TestPorts, id: string, name: string): Promise<void> {
  await ports.root.writeFile(`${id}/.house-autosave/${name}`, soundDocumentOf(id))
}

/** Gives `id` a never-saved project whose newest snapshot was taken at `time` milliseconds. */
function neverSavedAt(ports: TestPorts, id: string, time: number): Promise<void> {
  return writeNeverSaved(ports, id, `snapshot-${time}.json`)
}

describe('the request that the bare address opens', () => {
  it('gives the project of the latest record', async () => {
    const ports = await portsWithRecords({
      older: EARLIER_USE,
      newer: LATEST_USE,
      oldest: LONG_AGO,
    })

    const request = await startProject(ports, create)

    expect(request).toEqual({ id: 'newer', location: IN_WORKSPACE, create })
  })

  it('gives a project with two readable plan files, which does not open until the user chooses', async () => {
    const ports = rebuildPorts()
    await storeTwoReadableFiles(ports, 'both', { main: 'Main file', second: 'Second file' })
    await ports.index.put(soundRecordOf('both', { lastUsedAt: LATEST_USE }))

    const request = await startProject(ports, create)

    expect(request).toEqual({ id: 'both', location: IN_WORKSPACE, create })
    expect(await failureOf(ports, request)).toMatchObject({
      kind: 'two-files',
      files: { state: 'both-readable' },
    })
    expect(await ports.locks.heldIds()).toEqual(new Set())
  })

  it('gives the project that holds only a recovery snapshot, so a never-saved project is offered its recovery', async () => {
    const ports = rebuildPorts()
    await ports.workspace.snapshots('never-saved').writeSnapshot(soundProject())

    const request = await startProject(ports, create)

    expect(request).toEqual({ id: 'never-saved', location: IN_WORKSPACE, create })
  })

  it('gives the never-saved project whose recovery snapshot is the newest, whatever the order of the ids', async () => {
    const ports = rebuildPorts()
    await ports.root.writeFile(
      `zulu/.house-autosave/snapshot-${OLDER_SNAPSHOT_TIME}.json`,
      soundDocumentOf('zulu'),
    )
    await ports.root.writeFile(
      `alpha/.house-autosave/snapshot-${NEWER_SNAPSHOT_TIME}.json`,
      soundDocumentOf('alpha'),
    )

    const request = await startProject(ports, create)

    expect(request).toEqual({ id: 'alpha', location: IN_WORKSPACE, create })
  })

  it('gives a new project under a new id when the index holds no record', async () => {
    const ports = rebuildPorts()

    const request = await startProject(ports, create)

    expect(request).toEqual({ id: request.id, location: IN_WORKSPACE, create })
    expect(request.id).toMatch(NEW_PROJECT_ID_PATTERN)
    expect(isValidProjectId(request.id)).toBe(true)
  })

  it('gives another new id at each start of an empty browser', async () => {
    const ports = rebuildPorts()

    const first = await startProject(ports, create)
    const second = await startProject(ports, create)

    expect(second.id).not.toBe(first.id)
  })

  it('starts in the project named current when the store holds only that project and no index, and then the index has its record', async () => {
    const ports = rebuildPorts()
    await placeSound(ports, ['current'])
    expect(await ports.index.all()).toEqual([])

    const request = await startProject(ports, create)

    expect(request).toEqual({ id: 'current', location: IN_WORKSPACE, create })
    expect(await ports.index.all()).toEqual([soundRecordOf('current')])
  })

  it('gives a folder project that was used last, with nothing to create', async () => {
    const ports = await portsWithRecords({ browser: EARLIER_USE })
    await ports.index.put(folderRecord(FOLDER_ID, { lastUsedAt: LATEST_USE }))

    const request = await startProject(ports, create)

    expect(request).toStrictEqual({ id: FOLDER_ID, location: IN_FOLDER })
  })

  it('gives the project used last when a folder and a browser project both have records', async () => {
    const ports = await portsWithRecords({ browser: LATEST_USE })
    await ports.index.put(folderRecord(FOLDER_ID, { lastUsedAt: EARLIER_USE }))

    const request = await startProject(ports, create)

    expect(request).toEqual({ id: 'browser', location: IN_WORKSPACE, create })
  })
})

describe('the request when a never-saved project and a record both exist', () => {
  const neverSavedRequest = { id: NEVER_SAVED_ID, location: IN_WORKSPACE, create }

  it('gives the never-saved project whose snapshot is newer than the latest record', async () => {
    const ports = await portsWithRecords({ saved: LATEST_USE })
    await neverSavedAt(ports, NEVER_SAVED_ID, LATEST_USE_TIME + 1)

    const request = await startProject(ports, create)

    expect(request).toEqual(neverSavedRequest)
  })

  it('gives the latest record when it was used after the newest never-saved snapshot', async () => {
    const ports = await portsWithRecords({ saved: LATEST_USE })
    await neverSavedAt(ports, NEVER_SAVED_ID, LATEST_USE_TIME - 1)

    const request = await startProject(ports, create)

    expect(request).toEqual({ id: 'saved', location: IN_WORKSPACE, create })
  })

  it("gives the never-saved project when its snapshot time equals the latest record's time of use", async () => {
    const ports = await portsWithRecords({ saved: LATEST_USE })
    await neverSavedAt(ports, NEVER_SAVED_ID, LATEST_USE_TIME)

    const request = await startProject(ports, create)

    expect(request).toEqual(neverSavedRequest)
  })

  it('gives the never-saved project when the latest record has no time of use', async () => {
    const ports = rebuildPorts()
    await placeSound(ports, ['saved'])
    await ports.index.put(soundRecordOf('saved', { lastUsedAt: undefined }))
    await neverSavedAt(ports, NEVER_SAVED_ID, 1)

    const request = await startProject(ports, create)

    expect(request).toEqual(neverSavedRequest)
  })

  it("gives the never-saved project when the latest record's time of use does not parse", async () => {
    const ports = await portsWithRecords({ saved: 'not a time' })
    await neverSavedAt(ports, NEVER_SAVED_ID, 1)

    const request = await startProject(ports, create)

    expect(request).toEqual(neverSavedRequest)
  })

  it('gives the latest record over a never-saved project whose snapshot has no time', async () => {
    const ports = await portsWithRecords({ saved: LONG_AGO })
    await writeNeverSaved(ports, NEVER_SAVED_ID, 'snapshot-without-a-time.json')

    const request = await startProject(ports, create)

    expect(request).toEqual({ id: 'saved', location: IN_WORKSPACE, create })
  })

  it('gives the never-saved project over an older folder record', async () => {
    const ports = rebuildPorts()
    await ports.index.put(folderRecord(FOLDER_ID, { lastUsedAt: EARLIER_USE }))
    await neverSavedAt(ports, NEVER_SAVED_ID, LATEST_USE_TIME)

    const request = await startProject(ports, create)

    expect(request).toEqual(neverSavedRequest)
  })

  it('gives the latest record and warns when the lookup of never-saved projects fails', async () => {
    const ports = await portsWithRecords({ saved: LATEST_USE })
    await neverSavedAt(ports, NEVER_SAVED_ID, LATEST_USE_TIME + 1)
    const failure = new Error('lookup failed')
    vi.spyOn(ports.workspace, 'recoverableProjects').mockRejectedValue(failure)

    const request = await startProject(ports, create)

    expect(request).toEqual({ id: 'saved', location: IN_WORKSPACE, create })
    expect(console.warn).toHaveBeenCalledWith(expect.any(String), failure)
  })

  it('gives a new project when the lookup of never-saved projects fails and the index holds no record', async () => {
    const ports = rebuildPorts()
    vi.spyOn(ports.workspace, 'recoverableProjects').mockRejectedValue(new Error('lookup failed'))

    const request = await startProject(ports, create)

    expect(request).toEqual({ id: request.id, location: IN_WORKSPACE, create })
    expect(request.id).toMatch(NEW_PROJECT_ID_PATTERN)
  })
})

describe('what the start leaves alone', () => {
  it('opens nothing, locks nothing, and stores no document', async () => {
    const stored = await portsWithRecords({ kept: LATEST_USE })
    const empty = rebuildPorts()
    const storedBytes = await stored.root.readFile('kept/vernacular.json')
    const acquire = vi.spyOn(stored.locks, 'tryAcquire')
    const saveToStored = vi.spyOn(stored.workspace, 'save')
    const acquireWhenEmpty = vi.spyOn(empty.locks, 'tryAcquire')
    const saveToEmpty = vi.spyOn(empty.workspace, 'save')

    await startProject(stored, create)
    await startProject(empty, create)

    expect(acquire).not.toHaveBeenCalled()
    expect(acquireWhenEmpty).not.toHaveBeenCalled()
    expect(saveToStored).not.toHaveBeenCalled()
    expect(saveToEmpty).not.toHaveBeenCalled()
    expect([...stored.lockRegistry]).toEqual([])
    expect([...empty.lockRegistry]).toEqual([])
    expect(await stored.root.readFile('kept/vernacular.json')).toEqual(storedBytes)
    expect((await stored.workspace.list()).map((summary) => summary.id)).toEqual(['kept'])
    expect(await empty.workspace.list()).toEqual([])
    expect(idsOf(await empty.index.all())).toEqual([])
  })
})
