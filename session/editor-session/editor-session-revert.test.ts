import { describe, expect, it } from 'vitest'
import {
  addWall,
  createEmptyProject,
  createFloor,
  createWall,
  deriveFloorPlanGeometry,
  roomTarget,
  setRoomName,
  type HistoryEntry,
  type Point,
  type Project,
} from '../../core'
import { createEditorSession, type EditorSession } from './editor-session'
import type { SessionChange } from './session-change'

const FLOOR_ID = 'floor-ground'
const WIDTH_MM = 4000
const DEPTH_MM = 3000
const MIDDLE_MM = 2000

function projectWithWalls(ends: readonly (readonly [Point, Point])[]): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  const walls = ends.map(([start, end], index) => createWall(start, end, { id: `wall-${index}` }))
  project.floors = [createFloor('Ground', { id: FLOOR_ID, walls })]
  return project
}

function roomsOf(project: Readonly<Project>) {
  const [floor] = project.floors
  return deriveFloorPlanGeometry(floor!, { records: project.roomRecords }).rooms
}

/** One closed room, which has a name and so a stored record. */
function sessionWithNamedRoom(): EditorSession {
  const southWest = { x: 0, y: 0 }
  const southEast = { x: WIDTH_MM, y: 0 }
  const northEast = { x: WIDTH_MM, y: DEPTH_MM }
  const northWest = { x: 0, y: DEPTH_MM }
  const session = createEditorSession(
    projectWithWalls([
      [southWest, southEast],
      [southEast, northEast],
      [northEast, northWest],
      [northWest, southWest],
    ]),
  )
  session.dispatch(setRoomName(roomTarget(roomsOf(session.getProject())[0]!), 'Pantry'))
  return session
}

function partition() {
  return addWall(FLOOR_ID, { x: MIDDLE_MM, y: 0 }, { x: MIDDLE_MM, y: DEPTH_MM })
}

/** The session after the wall, with a copy of the project from each side of it. */
function withAWall(session: EditorSession, command = partition()) {
  const before = structuredClone(session.getProject())
  session.dispatch(command)
  const after = structuredClone(session.getProject())
  return { session, before, after, wallId: command.params.wall.id }
}

function newestStanding(session: EditorSession): HistoryEntry {
  const step = session.standingStep()
  if (step === undefined) throw new Error('expected a step that stands')
  return step
}

function expectRevertUndoRedo({ session, before, after }: ReturnType<typeof withAWall>): void {
  expect(session.revert(newestStanding(session)).status).toBe('applied')
  expect(session.getProject()).toStrictEqual(before)
  session.undo()
  expect(session.getProject()).toStrictEqual(after)
  session.redo()
  expect(session.getProject()).toStrictEqual(before)
}

function listen(session: EditorSession): SessionChange[] {
  const changes: SessionChange[] = []
  session.subscribe((change) => changes.push(change))
  return changes
}

describe('taking back the step of a wall in a session', () => {
  it('gives a split room its record back as it was before the wall', () => {
    const split = withAWall(sessionWithNamedRoom())
    expect(roomsOf(split.after)).toHaveLength(2)
    expect(split.after.roomRecords).not.toEqual(split.before.roomRecords)

    expectRevertUndoRedo(split)
  })

  it('takes back both walls that a line over an existing wall stored', () => {
    const covered = projectWithWalls([
      [
        { x: 1000, y: 0 },
        { x: 2000, y: 0 },
      ],
    ])
    const line = addWall(FLOOR_ID, { x: 0, y: 0 }, { x: 3000, y: 0 })
    const drawn = withAWall(createEditorSession(covered), line)
    expect(drawn.after.floors[0]!.walls).toHaveLength(3)

    expectRevertUndoRedo(drawn)
  })

  it('tells each subscriber once, with the reversed changes, and derives a new scene graph', () => {
    const { session, wallId } = withAWall(sessionWithNamedRoom())
    const graph = session.getSceneGraph()
    const changes = listen(session)

    const outcome = session.revert(newestStanding(session))

    if (outcome.status !== 'applied') throw new Error(`expected applied, got ${outcome.status}`)
    expect(outcome.changes.removed).toEqual([{ kind: 'wall', id: wallId }])
    expect(outcome.changes.created).toEqual([])
    const { changes: reversed } = outcome
    expect(changes).toEqual([{ working: reversed, committed: reversed, fromHistory: true }])
    expect(session.getSceneGraph()).not.toBe(graph)
  })
})

describe('a revert that a session refuses', () => {
  it.each([
    ['holds a step', [addWall(FLOOR_ID, { x: 0, y: 6000 }, { x: WIDTH_MM, y: 6000 })]],
    ['holds no step yet', []],
  ])('tells nobody and leaves open a transaction that %s', (_name, commands) => {
    const { session } = withAWall(sessionWithNamedRoom())
    const wallStep = newestStanding(session)
    session.dispatch(addWall(FLOOR_ID, { x: 0, y: 5000 }, { x: WIDTH_MM, y: 5000 }))
    const transaction = session.beginTransaction('Draw walls')
    for (const command of commands) transaction.dispatch(command)
    const changes = listen(session)

    expect(session.revert(wallStep)).toEqual({ status: 'unchanged' })

    expect(changes).toEqual([])
    expect(transaction.isOpen()).toBe(true)
  })
})
