import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addFloor, addWall, createEmptyProject, renameFloor } from '../../core'
import { InMemoryDirectory, InMemoryProjectStore } from '../../storage'
import { createEditorSession } from '../editor-session/editor-session'
import { wrapSnapshots } from '../handle/handle-test-kit'
import { createAutosave } from './create-autosave'

const DELAY_MS = 500
const PROJECT_ID = 'current'
const WALL_LENGTH_MM = 4000
const PLAN_FILE = `${PROJECT_ID}/vernacular.json`

interface Hold {
  /** Resolves when the held step is reached. */
  readonly reached: Promise<void>
  release(): void
  /** What the held step awaits before it goes on. */
  pass(): Promise<void>
}

function createHold(): Hold {
  let reach: () => void = () => undefined
  let release: () => void = () => undefined
  const reached = new Promise<void>((resolve) => (reach = resolve))
  const released = new Promise<void>((resolve) => (release = resolve))
  const pass = () => {
    reach()
    return released
  }
  return { reached, release, pass }
}

/** The snapshots of the store's project, whose writes wait for the hold. */
function heldSnapshots(store: InMemoryProjectStore, hold: Hold) {
  const real = store.snapshots(PROJECT_ID)
  return wrapSnapshots(real, {
    writeSnapshot: async (project) => {
      await hold.pass()
      await real.writeSnapshot(project)
    },
  })
}

function setUp(hold?: Hold, directory = new InMemoryDirectory()) {
  const session = createEditorSession(
    createEmptyProject({ name: 'Test', units: 'metric', period: 'modern', appVersion: '0.0.0' }),
  )
  const floor = addFloor('Ground')
  session.dispatch(floor)
  const store = new InMemoryProjectStore(directory)
  const statuses: string[] = []
  const autosave = createAutosave({
    session,
    store,
    projectId: PROJECT_ID,
    delayMs: DELAY_MS,
    onStatusChange: (status) => statuses.push(status),
    ...(hold && { snapshots: heldSnapshots(store, hold) }),
  })
  const floorId = floor.params.floor.id
  const wall = addWall(floorId, { x: 0, y: 0 }, { x: WALL_LENGTH_MM, y: 0 })
  return { session, store, statuses, autosave, floorId, wall }
}

/** The floor of the stored project: its name and its number of walls. */
async function storedFloor(store: InMemoryProjectStore) {
  const read = await store.read(PROJECT_ID)
  if (!read.ok) throw new Error(`Expected a stored project: ${JSON.stringify(read.failure)}`)
  const floor = read.value.project.floors[0]!
  return { name: floor.name, walls: floor.walls.length }
}

describe('createAutosave and a transaction of the session', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('reports nothing as pending for a step and schedules no save', async () => {
    const { session, store, statuses, autosave, wall } = setUp()
    const saveSpy = vi.spyOn(store, 'save')

    session.beginTransaction('Draw a wall').dispatch(wall)
    await vi.advanceTimersByTimeAsync(DELAY_MS)

    expect(statuses).toEqual([])
    expect(saveSpy).not.toHaveBeenCalled()
    expect(autosave.hasWorkLeft()).toBe(false)
    autosave.dispose()
  })

  it('reports nothing as pending for a transaction that is discarded', async () => {
    const { session, store, statuses, autosave, wall } = setUp()
    const saveSpy = vi.spyOn(store, 'save')
    const transaction = session.beginTransaction('Draw a wall')
    transaction.dispatch(wall)

    transaction.discard()
    await vi.advanceTimersByTimeAsync(DELAY_MS)

    expect(statuses).toEqual([])
    expect(saveSpy).not.toHaveBeenCalled()
    autosave.dispose()
  })

  it('reports pending at the commit and then saves the wall that the transaction drew', async () => {
    const { session, store, statuses, autosave, wall } = setUp()
    const transaction = session.beginTransaction('Draw a wall')
    transaction.dispatch(wall)

    transaction.commit()
    await vi.advanceTimersByTimeAsync(DELAY_MS)

    expect(statuses).toEqual(['pending', 'saved'])
    expect(await storedFloor(store)).toEqual({ name: 'Ground', walls: 1 })
    autosave.dispose()
  })

  it('stores none of the steps when the write fires while a transaction is open', async () => {
    const { session, store, autosave, floorId, wall } = setUp()
    session.dispatch(renameFloor(floorId, 'Parlor'))
    session.beginTransaction('Draw a wall').dispatch(wall)

    await vi.advanceTimersByTimeAsync(DELAY_MS)

    expect(await storedFloor(store)).toEqual({ name: 'Parlor', walls: 0 })
    autosave.dispose()
  })

  it('stores none of the steps for an explicit save while a transaction is open', async () => {
    const { session, store, autosave, wall } = setUp()
    session.beginTransaction('Draw a wall').dispatch(wall)

    await autosave.save()

    expect(await storedFloor(store)).toEqual({ name: 'Ground', walls: 0 })
    autosave.dispose()
  })
})

describe('createAutosave with a transaction that starts while a write runs', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('stores the project as it was when the write started, and a discard leaves it so', async () => {
    const hold = createHold()
    const { session, store, autosave, floorId, wall } = setUp(hold)
    const saveSpy = vi.spyOn(store, 'save')
    session.dispatch(renameFloor(floorId, 'Parlor'))
    const written = autosave.save()
    await hold.reached

    const transaction = session.beginTransaction('Draw a wall')
    transaction.dispatch(wall)
    hold.release()
    await written

    expect(session.getProject().floors[0]!.walls).toHaveLength(1)
    expect(await storedFloor(store)).toEqual({ name: 'Parlor', walls: 0 })

    transaction.discard()
    await vi.advanceTimersByTimeAsync(DELAY_MS)

    expect(await storedFloor(store)).toEqual({ name: 'Parlor', walls: 0 })
    expect(session.getProject().floors[0]!.walls).toHaveLength(0)
    expect(saveSpy).toHaveBeenCalledTimes(1)
    autosave.dispose()
  })

  it('stores no step of a transaction that starts while the save reads the old file', async () => {
    const directory = new InMemoryDirectory()
    const { session, store, autosave, floorId, wall } = setUp(undefined, directory)
    await autosave.save()
    session.dispatch(renameFloor(floorId, 'Parlor'))
    const hold = createHold()
    const readFile = directory.readFile.bind(directory)
    directory.readFile = async (path) => {
      if (path === PLAN_FILE) await hold.pass()
      return readFile(path)
    }

    const written = autosave.save()
    await hold.reached
    session.beginTransaction('Draw a wall').dispatch(wall)
    hold.release()
    await written

    expect(await storedFloor(store)).toEqual({ name: 'Parlor', walls: 0 })
    autosave.dispose()
  })

  it('stores a transaction that is committed after the write with the next write', async () => {
    const hold = createHold()
    const { session, store, statuses, autosave, floorId, wall } = setUp(hold)
    session.dispatch(renameFloor(floorId, 'Parlor'))
    const written = autosave.save()
    await hold.reached
    const transaction = session.beginTransaction('Draw a wall')
    transaction.dispatch(wall)
    hold.release()
    await written

    transaction.commit()
    await vi.advanceTimersByTimeAsync(DELAY_MS)
    await autosave.flush()

    expect(await storedFloor(store)).toEqual({ name: 'Parlor', walls: 1 })
    expect(statuses.at(-1)).toBe('saved')
    autosave.dispose()
  })
})
