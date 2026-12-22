import { describe, expect, it } from 'vitest'
import {
  addFloor,
  createEmptyProject,
  renameFloor,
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

/** A session on a project that already holds a floor, with no step to undo. */
function sessionOnProjectWithFloor(): EditorSession {
  const project = emptyProject()
  createEditorSession(project).dispatch(addFloor('Ground'))
  return createEditorSession(project)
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

describe('what a session reports for a dispatch', () => {
  it('returns the change set of the command as applied', () => {
    const session = createEditorSession(emptyProject())
    const command = addFloor('Ground')

    const outcome = session.dispatch(command)

    expect(outcome.status).toBe('applied')
    expect(outcome.status === 'applied' && outcome.changes.floors.created).toEqual([
      command.params.floor.id,
    ])
  })

  it('tells each subscriber the change set of the command, as the working and the committed change', () => {
    const session = createEditorSession(emptyProject())
    const changes = listen(session)

    const outcome = session.dispatch(addFloor('Ground'))

    expect(changes).toHaveLength(1)
    expect(changes[0]).toEqual({ working: changesOf(outcome), committed: changesOf(outcome) })
  })

  it('returns unchanged and tells no subscriber when a floor is renamed to the name it has', () => {
    const session = sessionOnProjectWithFloor()
    const floor = session.getProject().floors[0]!
    const changes = listen(session)

    const outcome = session.dispatch(renameFloor(floor.id, floor.name))

    expect(outcome).toEqual({ status: 'unchanged' })
    expect(changes).toEqual([])
  })

  it('keeps the redo stack when a command changes nothing', () => {
    const session = createEditorSession(emptyProject())
    session.dispatch(addFloor('Ground'))
    session.undo()

    session.dispatch(renameFloor('floor-that-is-not-there', 'Nothing'))

    expect(session.canRedo()).toBe(true)
  })
})

describe('a rename and a rename back of one floor, through a session', () => {
  it('tells the subscriber twice, each time with the change set of its own command', () => {
    const session = sessionOnProjectWithFloor()
    const floor = session.getProject().floors[0]!
    const changes = listen(session)

    session.dispatch(renameFloor(floor.id, 'Parlor'))
    session.dispatch(renameFloor(floor.id, floor.name))

    expect(changes.map((change) => change.working.floors.changed)).toEqual([[floor.id], [floor.id]])
    expect(changes.map((change) => change.committed?.floors.changed)).toEqual([
      [floor.id],
      [floor.id],
    ])
  })

  it('leaves two steps to undo after a rename and a rename back on a project that was opened with its floor', () => {
    const session = sessionOnProjectWithFloor()
    const floor = session.getProject().floors[0]!

    session.dispatch(renameFloor(floor.id, 'Parlor'))
    session.dispatch(renameFloor(floor.id, floor.name))
    expect(session.canRedo()).toBe(false)
    session.undo()
    expect(session.getProject().floors[0]!.name).toBe('Parlor')
    session.undo()

    expect(session.getProject().floors[0]!.name).toBe(floor.name)
    expect(session.canUndo()).toBe(false)
  })

  it('leaves the undo of the step before them when the floor was added in the session', () => {
    const session = createEditorSession(emptyProject())
    session.dispatch(addFloor('Ground'))
    const floor = session.getProject().floors[0]!

    session.dispatch(renameFloor(floor.id, 'Parlor'))
    session.dispatch(renameFloor(floor.id, floor.name))

    expect(session.canUndo()).toBe(true)
    expect(session.canRedo()).toBe(false)
  })
})
