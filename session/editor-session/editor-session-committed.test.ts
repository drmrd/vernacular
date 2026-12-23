import { describe, expect, it } from 'vitest'
import { addFloor, addWall, createEmptyProject, type Project } from '../../core'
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

function wallAt(floorId: string, row: number) {
  const y = row * WALL_SPACING_MM
  return addWall(floorId, { x: 0, y }, { x: WALL_LENGTH_MM, y })
}

function wallCount(project: Readonly<Project>): number {
  return project.floors[0]!.walls.length
}

function listen(session: EditorSession): SessionChange[] {
  const changes: SessionChange[] = []
  session.subscribe((change) => changes.push(change))
  return changes
}

describe('the committed project of a session', () => {
  it('is the project itself while no transaction is open', () => {
    const { session, floorId } = sessionOnProjectWithFloor()
    expect(session.getCommittedProject()).toBe(session.getProject())

    session.dispatch(wallAt(floorId, 0))

    expect(session.getCommittedProject()).toBe(session.getProject())
    expect(wallCount(session.getCommittedProject())).toBe(1)
  })

  it('leaves out every step of the transaction that is open', () => {
    const { session, floorId } = sessionOnProjectWithFloor()
    session.dispatch(wallAt(floorId, 0))
    const transaction = session.beginTransaction('Draw walls')

    transaction.dispatch(wallAt(floorId, 1))
    transaction.dispatch(wallAt(floorId, 2))

    expect(wallCount(session.getProject())).toBe(3)
    expect(wallCount(session.getCommittedProject())).toBe(1)
  })

  it('is the project again after the commit, with every step in it', () => {
    const { session, floorId } = sessionOnProjectWithFloor()
    const transaction = session.beginTransaction('Draw walls')
    transaction.dispatch(wallAt(floorId, 1))

    transaction.commit()

    expect(session.getCommittedProject()).toBe(session.getProject())
    expect(wallCount(session.getCommittedProject())).toBe(1)
  })
})

describe('the discard of a transaction in a session', () => {
  it('puts the project back to the committed one and ends the transaction', () => {
    const { session, floorId } = sessionOnProjectWithFloor()
    const transaction = session.beginTransaction('Draw walls')
    transaction.dispatch(wallAt(floorId, 1))

    transaction.discard()

    expect(wallCount(session.getProject())).toBe(0)
    expect(session.getCommittedProject()).toBe(session.getProject())
    expect(transaction.isOpen()).toBe(false)
    expect(session.canUndo()).toBe(false)
  })

  it('tells a subscriber the changes back as the working change, with no committed change', () => {
    const { session, floorId } = sessionOnProjectWithFloor()
    const wall = wallAt(floorId, 1)
    const transaction = session.beginTransaction('Draw walls')
    transaction.dispatch(wall)
    const changes = listen(session)

    transaction.discard()

    expect(changes).toHaveLength(1)
    expect(changes[0]?.committed).toBeNull()
    expect(changes[0]?.working.removed).toEqual([{ kind: 'wall', id: wall.params.wall.id }])
  })

  it('tells no subscriber when the transaction held no step', () => {
    const { session } = sessionOnProjectWithFloor()
    const transaction = session.beginTransaction('Draw walls')
    const changes = listen(session)

    transaction.discard()

    expect(changes).toEqual([])
  })
})
