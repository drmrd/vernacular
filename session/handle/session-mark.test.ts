import { describe, expect, it } from 'vitest'
import { addFloor, addWall, createEmptyProject, renameFloor } from '../../core'
import { createEditorSession } from '../editor-session/editor-session'
import { markSession } from './session-mark'

const WALL_LENGTH_MM = 4000

/** A session with one floor, and the id of the floor. */
function sessionWithAFloor() {
  const session = createEditorSession(
    createEmptyProject({ name: 'Test', units: 'metric', period: 'modern', appVersion: '0.0.0' }),
  )
  const floor = addFloor('Ground')
  session.dispatch(floor)
  return { session, floorId: floor.params.floor.id }
}

function wall(floorId: string) {
  return addWall(floorId, { x: 0, y: 0 }, { x: WALL_LENGTH_MM, y: 0 })
}

describe('the mark of a session', () => {
  it('is unchanged until a change to the document reaches the session', () => {
    const { session, floorId } = sessionWithAFloor()
    const mark = markSession(session)
    expect(mark.unchanged()).toBe(true)

    session.dispatch(renameFloor(floorId, 'Parlor'))

    expect(mark.unchanged()).toBe(false)
  })

  it('stays unchanged while a transaction holds steps that are not committed', () => {
    const { session, floorId } = sessionWithAFloor()
    const mark = markSession(session)

    session.beginTransaction('Draw a wall').dispatch(wall(floorId))

    expect(mark.unchanged()).toBe(true)
  })

  it('stays unchanged after a transaction with steps is discarded', () => {
    const { session, floorId } = sessionWithAFloor()
    const mark = markSession(session)
    const transaction = session.beginTransaction('Draw a wall')
    transaction.dispatch(wall(floorId))

    transaction.discard()

    expect(mark.unchanged()).toBe(true)
  })

  it('is changed by the commit of a transaction that held a step', () => {
    const { session, floorId } = sessionWithAFloor()
    const mark = markSession(session)
    const transaction = session.beginTransaction('Draw a wall')
    transaction.dispatch(wall(floorId))

    transaction.commit()

    expect(mark.unchanged()).toBe(false)
  })
})
