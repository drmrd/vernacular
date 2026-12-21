import { describe, expect, it } from 'vitest'
import {
  addFloor,
  addWall,
  createEmptyProject,
  setWallThickness,
  type DispatchOutcome,
  type Project,
  type Rejection,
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

const WALL_END_MM = 4000

/** A session with one floor and one wall, and the ids of both. */
function sessionWithAWall(): { session: EditorSession; floorId: string; wallId: string } {
  const session = createEditorSession(emptyProject())
  const floor = addFloor('Ground')
  const wall = addWall(floor.params.floor.id, { x: 0, y: 0 }, { x: WALL_END_MM, y: 0 })
  session.dispatch(floor)
  session.dispatch(wall)
  return { session, floorId: floor.params.floor.id, wallId: wall.params.wall.id }
}

function rejectionOf(outcome: DispatchOutcome): Rejection {
  if (outcome.status !== 'rejected') throw new Error(`expected rejected, got ${outcome.status}`)
  return outcome.rejection
}

function listen(session: EditorSession): SessionChange[] {
  const changes: SessionChange[] = []
  session.subscribe((change) => changes.push(change))
  return changes
}

describe('a session that is given a command that breaks a rule', () => {
  it('returns the rejection of the rule, with its name, message, and detail', () => {
    const { session, floorId, wallId } = sessionWithAWall()

    const outcome = session.dispatch(setWallThickness(floorId, wallId, 0))

    expect(rejectionOf(outcome)).toEqual({
      rule: 'length/positive',
      message: 'Thickness must be a positive length up to 100 m',
      detail: { label: 'Thickness', valueMm: 0 },
    })
  })

  it('tells no subscriber', () => {
    const { session, floorId, wallId } = sessionWithAWall()
    const changes = listen(session)

    session.dispatch(setWallThickness(floorId, wallId, 0))

    expect(changes).toEqual([])
  })

  it('keeps the document, the scene graph, and the history as they were', () => {
    const { session, floorId, wallId } = sessionWithAWall()
    const project = session.getProject()
    const sceneGraph = session.getSceneGraph()

    session.dispatch(setWallThickness(floorId, wallId, 0))

    expect(session.getProject()).toBe(project)
    expect(session.getSceneGraph()).toBe(sceneGraph)
    expect(session.canRedo()).toBe(false)
    expect(session.undo().status).toBe('applied')
    expect(session.getProject().floors[0]?.walls).toEqual([])
  })

  it('keeps a step that can be redone, and the next command is announced as usual', () => {
    const { session, floorId, wallId } = sessionWithAWall()
    session.undo()
    const changes = listen(session)

    session.dispatch(setWallThickness(floorId, wallId, 0))

    expect(session.canRedo()).toBe(true)
    expect(changes).toEqual([])
    expect(session.redo().status).toBe('applied')
    expect(changes).toHaveLength(1)
  })
})
