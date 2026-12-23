import { describe, expect, it } from 'vitest'
import {
  addFloor,
  addWall,
  createEmptyProject,
  isEmptyChangeSet,
  renameFloor,
  setWallThickness,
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

/** Three walls side by side, so that none of them covers another. */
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

function wallIds(session: EditorSession): string[] {
  return session.getProject().floors[0]!.walls.map((wall) => wall.id)
}

function idsOf(walls: readonly { params: { wall: { id: string } } }[]): string[] {
  return walls.map((command) => command.params.wall.id)
}

describe('a step of a transaction in a session', () => {
  it('shows in the project and in the scene graph before the commit', () => {
    const { session, floorId } = sessionOnProjectWithFloor()
    const [wall] = threeWalls(floorId)
    const transaction = session.beginTransaction('Draw walls')

    const outcome = transaction.dispatch(wall!)

    expect(outcome.status).toBe('applied')
    expect(wallIds(session)).toEqual(idsOf([wall!]))
    expect(session.getSceneGraph().walls.map((node) => node.id)).toEqual(
      idsOf([wall!]).map((id) => `wall:${id}`),
    )
    expect(session.canRedo()).toBe(false)
  })

  it('tells a subscriber what it changed as the working change, with no committed change', () => {
    const { session, floorId } = sessionOnProjectWithFloor()
    const [wall] = threeWalls(floorId)
    const transaction = session.beginTransaction('Draw walls')
    const changes = listen(session)

    transaction.dispatch(wall!)

    expect(changes).toHaveLength(1)
    expect(changes[0]?.committed).toBeNull()
    expect(changes[0]?.working.created).toEqual(idsOf([wall!]).map((id) => ({ kind: 'wall', id })))
  })
})

describe('the state of a transaction in a session', () => {
  it('is open from the start until the commit', () => {
    const { session } = sessionOnProjectWithFloor()
    const transaction = session.beginTransaction('Draw walls')
    const openAtStart = transaction.isOpen()

    transaction.commit()

    expect(openAtStart).toBe(true)
    expect(transaction.isOpen()).toBe(false)
  })
})

describe('the commit of a transaction in a session', () => {
  function committedThreeWalls() {
    const { session, floorId } = sessionOnProjectWithFloor()
    const walls = threeWalls(floorId)
    const transaction = session.beginTransaction('Draw walls')
    walls.forEach((wall) => transaction.dispatch(wall))
    const changes = listen(session)
    const outcome = transaction.commit()
    return { session, walls, changes, outcome }
  }

  it('tells a subscriber an empty working change and the total as the committed change', () => {
    const { walls, changes, outcome } = committedThreeWalls()

    expect(changes).toHaveLength(1)
    expect(isEmptyChangeSet(changes[0]!.working)).toBe(true)
    expect(changes[0]?.committed?.created.map((ref) => ref.id).sort()).toEqual(idsOf(walls).sort())
    expect(outcome).toEqual({ status: 'applied', changes: changes[0]?.committed })
  })

  it('is taken back by one undo, which restores the project and the scene graph', () => {
    const { session } = committedThreeWalls()
    expect(wallIds(session)).toHaveLength(3)

    const outcome = session.undo()

    expect(outcome.status).toBe('applied')
    expect(wallIds(session)).toEqual([])
    expect(session.getSceneGraph().walls).toEqual([])
    expect(session.canUndo()).toBe(false)
    expect(session.canRedo()).toBe(true)
  })
})

function rejectionOfOutcome(outcome: DispatchOutcome): Rejection {
  if (outcome.status !== 'rejected') throw new Error(`expected rejected, got ${outcome.status}`)
  return outcome.rejection
}

describe('a step that breaks a rule in a transaction of a session', () => {
  function transactionWithOneWall() {
    const { session, floorId } = sessionOnProjectWithFloor()
    const [first, second] = threeWalls(floorId)
    const transaction = session.beginTransaction('Draw walls')
    transaction.dispatch(first!)
    const thinWall = setWallThickness(floorId, first!.params.wall.id, 0)
    return { session, transaction, first: first!, second: second!, thinWall }
  }

  it('is rejected with the rule, tells no subscriber, and leaves the transaction open', () => {
    const { session, transaction, first, thinWall } = transactionWithOneWall()
    const changes = listen(session)

    const outcome = transaction.dispatch(thinWall)

    expect(rejectionOfOutcome(outcome).rule).toBe('length/positive')
    expect(changes).toEqual([])
    expect(transaction.isOpen()).toBe(true)
    expect(wallIds(session)).toEqual(idsOf([first]))
  })

  it('leaves a replace with such a command as it was and tells no subscriber', () => {
    const { session, transaction, first, second, thinWall } = transactionWithOneWall()
    const changes = listen(session)

    const outcome = transaction.replace([first, second, thinWall])

    expect(rejectionOfOutcome(outcome).rule).toBe('length/positive')
    expect(changes).toEqual([])
    expect(wallIds(session)).toEqual(idsOf([first]))
    expect(transaction.commit().status).toBe('applied')
  })
})

describe('another write while a transaction of a session is open', () => {
  function sessionWithOneStepOpen() {
    const { session, floorId } = sessionOnProjectWithFloor()
    const [first, second] = threeWalls(floorId)
    const transaction = session.beginTransaction('Draw walls')
    transaction.dispatch(first!)
    const changes = listen(session)
    return { session, transaction, first: first!, second: second!, changes }
  }

  function committedIds(change: SessionChange | undefined): string[] {
    return (change?.committed?.created ?? []).map((ref) => ref.id)
  }

  it('leaves the undo available while the transaction is open', () => {
    const { session } = sessionWithOneStepOpen()

    expect(session.canUndo()).toBe(true)
  })

  it('has a dispatch commit the transaction first, so a subscriber hears the commit', () => {
    const { session, transaction, first, second, changes } = sessionWithOneStepOpen()

    session.dispatch(second)

    expect(committedIds(changes[0])).toEqual(idsOf([first]))
    expect(changes[1]?.committed?.created.map((ref) => ref.id)).toEqual(idsOf([second]))
    expect(transaction.isOpen()).toBe(false)
  })

  it('has an undo commit the transaction first, then take that step back', () => {
    const { session, transaction, first, changes } = sessionWithOneStepOpen()

    session.undo()

    expect(committedIds(changes[0])).toEqual(idsOf([first]))
    expect(changes[1]?.committed?.removed.map((ref) => ref.id)).toEqual(idsOf([first]))
    expect(transaction.isOpen()).toBe(false)
    expect(wallIds(session)).toEqual([])
  })

  it('has a redo commit the transaction first and report that nothing changed', () => {
    const { session, transaction, first, changes } = sessionWithOneStepOpen()

    const outcome = session.redo()

    expect(committedIds(changes[0])).toEqual(idsOf([first]))
    expect(outcome.status).toBe('unchanged')
    expect(transaction.isOpen()).toBe(false)
  })

  it('has a new transaction commit the open one first', () => {
    const { session, transaction, first, changes } = sessionWithOneStepOpen()

    const next = session.beginTransaction('Draw more walls')

    expect(committedIds(changes[0])).toEqual(idsOf([first]))
    expect(transaction.isOpen()).toBe(false)
    expect(next.isOpen()).toBe(true)
  })
})

describe('a step of a transaction that changes nothing', () => {
  function sessionWithOpenTransaction() {
    const { session, floorId } = sessionOnProjectWithFloor()
    const transaction = session.beginTransaction('Rename the floor')
    return { session, floorId, transaction }
  }

  it('is unchanged and tells no subscriber', () => {
    const { session, floorId, transaction } = sessionWithOpenTransaction()
    const changes = listen(session)

    const outcome = transaction.dispatch(renameFloor(floorId, session.getProject().floors[0]!.name))

    expect(outcome).toEqual({ status: 'unchanged' })
    expect(changes).toEqual([])
  })

  it('keeps the scene graph that was derived, instead of deriving it again', () => {
    const { session, floorId, transaction } = sessionWithOpenTransaction()
    const graph = session.getSceneGraph()
    expect(session.getSceneGraph()).toBe(graph)

    transaction.dispatch(renameFloor(floorId, session.getProject().floors[0]!.name))

    expect(session.getSceneGraph()).toBe(graph)
  })
})
