import { describe, expect, it, vi } from 'vitest'
import { addFloor, createEmptyProject } from '../../core'
import { createEditorSession } from './editor-session'

describe('a subscriber of a session', () => {
  it('is told once of an undo and once of a redo, and not when there is nothing to do', () => {
    const session = createEditorSession(
      createEmptyProject({ name: 'Test', units: 'metric', period: 'modern', appVersion: '0.0.0' }),
    )
    session.dispatch(addFloor('Ground'))
    const told = vi.fn()
    session.subscribe(told)

    session.undo()
    expect(told).toHaveBeenCalledTimes(1)
    session.undo()
    expect(told).toHaveBeenCalledTimes(1)

    session.redo()
    expect(told).toHaveBeenCalledTimes(2)
    session.redo()
    expect(told).toHaveBeenCalledTimes(2)
  })
})
