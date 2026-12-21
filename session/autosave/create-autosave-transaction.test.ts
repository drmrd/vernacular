import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addFloor, addWall, createEmptyProject, renameFloor } from '../../core'
import { InMemoryProjectStore } from '../../storage'
import { createEditorSession } from '../editor-session/editor-session'
import { createAutosave } from './create-autosave'

const DELAY_MS = 500
const PROJECT_ID = 'current'
const WALL_LENGTH_MM = 4000

function setUp() {
  const session = createEditorSession(
    createEmptyProject({ name: 'Test', units: 'metric', period: 'modern', appVersion: '0.0.0' }),
  )
  const floor = addFloor('Ground')
  session.dispatch(floor)
  const store = new InMemoryProjectStore()
  const statuses: string[] = []
  const autosave = createAutosave({
    session,
    store,
    projectId: PROJECT_ID,
    delayMs: DELAY_MS,
    onStatusChange: (status) => statuses.push(status),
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
