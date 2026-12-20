import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addFloor, createEmptyProject, renameFloor } from '../../core'
import { InMemoryProjectStore } from '../../storage'
import { createEditorSession } from '../editor-session/editor-session'
import { createAutosave } from './create-autosave'

const DELAY_MS = 500

function setUp() {
  const project = createEmptyProject({
    name: 'Test',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const session = createEditorSession(project)
  session.dispatch(addFloor('Ground'))
  const store = new InMemoryProjectStore()
  const statuses: string[] = []
  const autosave = createAutosave({
    session,
    store,
    projectId: 'current',
    delayMs: DELAY_MS,
    onStatusChange: (status) => statuses.push(status),
  })
  return { session, store, statuses, autosave }
}

describe('createAutosave and a command that changes nothing', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('schedules no save for a floor renamed to the name it has, and one for a real rename', async () => {
    const { session, store, statuses, autosave } = setUp()
    const saveSpy = vi.spyOn(store, 'save')
    const floor = session.getProject().floors[0]!

    session.dispatch(renameFloor(floor.id, floor.name))
    await vi.advanceTimersByTimeAsync(DELAY_MS)
    expect(statuses).toEqual([])
    expect(saveSpy).not.toHaveBeenCalled()

    session.dispatch(renameFloor(floor.id, 'Parlor'))
    await vi.advanceTimersByTimeAsync(DELAY_MS)
    expect(statuses).toEqual(['pending', 'saved'])
    expect(saveSpy).toHaveBeenCalledTimes(1)

    autosave.dispose()
  })
})
