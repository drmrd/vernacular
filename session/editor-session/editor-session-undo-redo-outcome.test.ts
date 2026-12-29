import { describe, expect, it } from 'vitest'
import {
  addFloor,
  createEmptyProject,
  type ChangeSet,
  type DispatchOutcome,
  type Project,
} from '../../core'
import { createEditorSession, type EditorSession } from './editor-session'
import type { SessionChange } from './session-change'

function emptyProject(): Project {
  return createEmptyProject({
    name: 'Test',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
}

function listen(session: EditorSession): SessionChange[] {
  const changes: SessionChange[] = []
  session.subscribe((change) => changes.push(change))
  return changes
}

/** The change set of an outcome that has to be applied. */
function changesOf(outcome: DispatchOutcome): ChangeSet {
  if (outcome.status !== 'applied') throw new Error('the command was not applied')
  return outcome.changes
}

describe('what a session reports for an undo and a redo', () => {
  it('returns the floor that the undo took away and the floor that the redo put back', () => {
    const session = createEditorSession(emptyProject())
    const command = addFloor('Ground')
    const floorId = command.params.floor.id
    session.dispatch(command)

    const undone = session.undo()
    const redone = session.redo()

    expect(undone.status === 'applied' && undone.changes.floors.removed).toEqual([floorId])
    expect(redone.status === 'applied' && redone.changes.floors.created).toEqual([floorId])
  })

  it('tells each subscriber the change set that the undo returns, as the working and the committed change', () => {
    const session = createEditorSession(emptyProject())
    session.dispatch(addFloor('Ground'))
    const changes = listen(session)

    const undone = session.undo()

    expect(changes).toHaveLength(1)
    expect(changes[0]).toEqual({
      working: changesOf(undone),
      committed: changesOf(undone),
      fromHistory: true,
    })
  })

  it('marks the change of a redo as one from the history', () => {
    const session = createEditorSession(emptyProject())
    session.dispatch(addFloor('Ground'))
    session.undo()
    const changes = listen(session)

    session.redo()

    expect(changes).toHaveLength(1)
    expect(changes[0]).toHaveProperty('fromHistory', true)
  })

  it('marks only the second change as from the history when an undo first commits a transaction', () => {
    const session = createEditorSession(emptyProject())
    session.beginTransaction('Add a floor').dispatch(addFloor('Ground'))
    const changes = listen(session)

    session.undo()

    expect(changes).toHaveLength(2)
    expect(changes[0]).not.toHaveProperty('fromHistory')
    expect(changes[1]).toHaveProperty('fromHistory', true)
  })

  it('marks no change of a dispatch, a transaction, or its steps and commit as from the history', () => {
    const session = createEditorSession(emptyProject())
    const changes = listen(session)

    session.dispatch(addFloor('Ground'))
    session.transact('Add a floor', [addFloor('Upper')])
    const transaction = session.beginTransaction('Add a floor')
    transaction.dispatch(addFloor('Attic'))
    transaction.commit()

    expect(changes).toHaveLength(4)
    for (const change of changes) expect(change).not.toHaveProperty('fromHistory')
  })

  it('returns unchanged and tells no subscriber when there is nothing to undo or redo', () => {
    const session = createEditorSession(emptyProject())
    const changes = listen(session)

    expect(session.undo()).toEqual({ status: 'unchanged' })
    expect(session.redo()).toEqual({ status: 'unchanged' })
    expect(changes).toEqual([])
  })
})
