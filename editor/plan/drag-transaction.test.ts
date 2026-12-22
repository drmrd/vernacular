import { describe, expect, it } from 'vitest'
import {
  addFloor,
  addWall,
  createEmptyProject,
  renameFloor,
  translateElements,
  type ElementRef,
  type Point,
} from '../../core'
import type { EditorSession } from '../../session'
import { createEditorSession } from '../../session/testing'
import { createDragTransaction } from './drag-transaction'

const WALL_START: Point = { x: 0, y: 0 }
const WALL_END: Point = { x: 4000, y: 0 }
const STEP: Point = { x: 100, y: 0 }

/** An invented project with one floor and one wall on it, as two committed steps. */
function sessionWithOneWall() {
  const session = createEditorSession(
    createEmptyProject({ name: 'Cottage', units: 'metric', period: 'modern', appVersion: '0.0.0' }),
  )
  const floor = addFloor('Ground')
  const wall = addWall(floor.params.floor.id, WALL_START, WALL_END)
  session.dispatch(floor)
  session.dispatch(wall)
  const wallRef: ElementRef = { kind: 'wall', id: wall.params.wall.id }
  return { session, floorId: floor.params.floor.id, wallRef }
}

function moveBy(wallRef: ElementRef, delta: Point) {
  return [translateElements([wallRef], delta)]
}

function wallStart(session: EditorSession): Point {
  return session.getProject().floors[0]!.walls[0]!.start
}

describe('a drag transaction', () => {
  it('is not active until the first update', () => {
    const { session } = sessionWithOneWall()

    expect(createDragTransaction(session, 'Move wall').isActive()).toBe(false)
  })

  it('shows its first update in the session before release', () => {
    const { session, wallRef } = sessionWithOneWall()
    const drag = createDragTransaction(session, 'Move wall')

    drag.update(moveBy(wallRef, STEP))

    expect(drag.isActive()).toBe(true)
    expect(wallStart(session)).toEqual(STEP)
    expect(session.getCommittedProject().floors[0]!.walls[0]!.start).toEqual(WALL_START)
  })

  it('replaces its content on each later update instead of adding to it', () => {
    const { session, wallRef } = sessionWithOneWall()
    const drag = createDragTransaction(session, 'Move wall')

    drag.update(moveBy(wallRef, STEP))
    drag.update(moveBy(wallRef, STEP))

    expect(wallStart(session)).toEqual(STEP)
  })

  it('leaves one history entry on commit, which one undo takes back', () => {
    const { session, wallRef } = sessionWithOneWall()
    const drag = createDragTransaction(session, 'Move wall')
    drag.update(moveBy(wallRef, STEP))
    drag.update(moveBy(wallRef, { x: 300, y: 0 }))

    drag.commit()
    session.undo()

    expect(drag.isActive()).toBe(false)
    expect(session.getProject().floors[0]!.walls).toHaveLength(1)
    expect(wallStart(session)).toEqual(WALL_START)
  })

  it('leaves no history entry on cancel, so the newest entry is still the wall', () => {
    const { session, wallRef } = sessionWithOneWall()
    const drag = createDragTransaction(session, 'Move wall')
    drag.update(moveBy(wallRef, STEP))

    drag.cancel()
    expect(drag.isActive()).toBe(false)
    expect(wallStart(session)).toEqual(WALL_START)
    session.undo()

    expect(session.getProject().floors[0]!.walls).toHaveLength(0)
  })

  it('is not active once another write has ended it, and a later update changes nothing', () => {
    const { session, floorId, wallRef } = sessionWithOneWall()
    const drag = createDragTransaction(session, 'Move wall')
    drag.update(moveBy(wallRef, STEP))
    session.dispatch(renameFloor(floorId, 'Main floor'))

    drag.update(moveBy(wallRef, { x: 900, y: 0 }))

    expect(drag.isActive()).toBe(false)
    expect(wallStart(session)).toEqual(STEP)
    expect(session.getProject().floors[0]!.name).toBe('Main floor')
  })
})
