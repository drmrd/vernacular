import { describe, expect, it } from 'vitest'
import {
  addFloor,
  addWall,
  createEmptyProject,
  setWallThickness,
  type ChangeSet,
  type DispatchOutcome,
  type Project,
  type Rejection,
} from '../../core'
import { createEditorSession, type EditorSession } from './editor-session'
import type { SessionChange } from './session-change'

const WALL_LENGTH_MM = 4000
const WALL_SPACING_MM = 2000

function emptyProject(): Project {
  return createEmptyProject({
    name: 'Test',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
}

/** A session on a project that holds one floor and has no step to undo, and the id of that floor. */
function sessionOnProjectWithFloor(): { session: EditorSession; floorId: string } {
  const project = emptyProject()
  const floor = addFloor('Ground')
  createEditorSession(project).dispatch(floor)
  return { session: createEditorSession(project), floorId: floor.params.floor.id }
}

function threeWalls(floorId: string) {
  return [0, 1, 2].map((row) =>
    addWall(
      floorId,
      { x: 0, y: row * WALL_SPACING_MM },
      { x: WALL_LENGTH_MM, y: row * WALL_SPACING_MM },
    ),
  )
}

function listen(session: EditorSession): SessionChange[] {
  const changes: SessionChange[] = []
  session.subscribe((change) => changes.push(change))
  return changes
}

/** The change set of an outcome that has to be applied. */
function changesOf(outcome: DispatchOutcome): ChangeSet {
  if (outcome.status !== 'applied') throw new Error('the group was not applied')
  return outcome.changes
}

function wallCount(session: EditorSession): number {
  return session.getProject().floors[0]!.walls.length
}

describe('a group of commands that a session applies with transact', () => {
  it('changes the project with every command and returns the change set of the whole group', () => {
    const { session, floorId } = sessionOnProjectWithFloor()
    const walls = threeWalls(floorId)

    const outcome = session.transact('Draw three walls', walls)

    expect(wallCount(session)).toBe(3)
    expect(
      outcome.status === 'applied' && outcome.changes.created.map((ref) => ref.id).sort(),
    ).toEqual(walls.map((wall) => wall.params.wall.id).sort())
  })

  it('tells each subscriber once, with the same change set as the working and the committed change', () => {
    const { session, floorId } = sessionOnProjectWithFloor()
    const changes = listen(session)

    const outcome = session.transact('Draw three walls', threeWalls(floorId))

    expect(changes).toHaveLength(1)
    expect(changes[0]).toEqual({ working: changesOf(outcome), committed: changesOf(outcome) })
  })

  it('is one undo step, taken back by one undo and brought back by one redo', () => {
    const { session, floorId } = sessionOnProjectWithFloor()
    session.transact('Draw three walls', threeWalls(floorId))

    session.undo()
    expect(wallCount(session)).toBe(0)
    expect(session.canUndo()).toBe(false)

    session.redo()
    expect(wallCount(session)).toBe(3)
  })

  it('is unchanged and tells no subscriber when the group holds no command', () => {
    const { session } = sessionOnProjectWithFloor()
    const changes = listen(session)

    const outcome = session.transact('Nothing', [])

    expect(outcome).toEqual({ status: 'unchanged' })
    expect(changes).toEqual([])
    expect(session.canUndo()).toBe(false)
  })
})

function rejectionOfOutcome(outcome: DispatchOutcome): Rejection {
  if (outcome.status !== 'rejected') throw new Error(`expected rejected, got ${outcome.status}`)
  return outcome.rejection
}

describe('a group of commands with one that breaks a rule, applied by a session', () => {
  function rejectedGroup() {
    const { session, floorId } = sessionOnProjectWithFloor()
    const [wall] = threeWalls(floorId)
    const changes = listen(session)
    const outcome = session.transact('Draw a thin wall', [
      wall!,
      setWallThickness(floorId, wall!.params.wall.id, 0),
    ])
    return { session, changes, outcome }
  }

  it('returns the rejection of the rule', () => {
    const { outcome } = rejectedGroup()

    expect(rejectionOfOutcome(outcome).rule).toBe('length/positive')
  })

  it('restores the project, adds no undo step, and tells no subscriber', () => {
    const { session, changes } = rejectedGroup()

    expect(wallCount(session)).toBe(0)
    expect(session.canUndo()).toBe(false)
    expect(changes).toEqual([])
  })
})
