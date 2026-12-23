import { describe, expect, it } from 'vitest'
import { addFloor, addWall, createEmptyProject } from '../../core'
import { createEditorSession, type EditorSession } from './editor-session'
import type { SessionChange } from './session-change'

function sessionWithFloor(): { session: EditorSession; floorId: string } {
  const project = createEmptyProject({
    name: 'Test',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const floor = addFloor('Ground')
  createEditorSession(project).dispatch(floor)
  return { session: createEditorSession(project), floorId: floor.params.floor.id }
}

function listen(session: EditorSession): SessionChange[] {
  const changes: SessionChange[] = []
  session.subscribe((change) => changes.push(change))
  return changes
}

describe('committing the change in progress in a session', () => {
  it('commits an open transaction as one undo step that a subscriber hears', () => {
    const { session, floorId } = sessionWithFloor()
    const transaction = session.beginTransaction('Draw walls')
    transaction.dispatch(addWall(floorId, { x: 0, y: 0 }, { x: 4000, y: 0 }))
    transaction.dispatch(addWall(floorId, { x: 0, y: 2000 }, { x: 4000, y: 2000 }))
    const changes = listen(session)

    session.commitChangeInProgress()

    expect(transaction.isOpen()).toBe(false)
    expect(changes).toHaveLength(1)
    expect(changes[0]?.committed?.created).toHaveLength(2)
    session.undo()
    expect(session.getProject().floors[0]!.walls).toHaveLength(0)
  })

  it('does nothing and records no step when no transaction is open', () => {
    const { session } = sessionWithFloor()
    const changes = listen(session)

    session.commitChangeInProgress()

    expect(changes).toEqual([])
    expect(session.canUndo()).toBe(false)
  })
})
