import { expect, it, vi } from 'vitest'
import { addWall, createEmptyProject, createFloor } from '../../core'
import { createEditorSession } from '../../session/testing'
import { dispatchWallVertex } from './dispatch-wall-vertex'
import type { WallToolState } from './wall-tool'

const GROUND = 'ground'
const start = { x: 0, y: 0 }
const end = { x: 4000, y: 0 }
const drawingFromStart: WallToolState = { phase: 'drawing', vertices: [start] }

function sessionWithOneWall() {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: GROUND })]
  const session = createEditorSession(project)
  session.dispatch(addWall(GROUND, start, end))
  const walls = () => session.getProject().floors[0]!.walls
  const retrace = () => dispatchWallVertex({ session, toolState: drawingFromStart }, end, GROUND)
  return { session, walls, retrace }
}

it('leaves the project and an available redo untouched when a retrace adds no wall', () => {
  const { session, walls, retrace } = sessionWithOneWall()
  session.dispatch(addWall(GROUND, { x: 0, y: 2000 }, { x: 4000, y: 2000 }))
  session.undo()
  const before = structuredClone(session.getProject())
  const listener = vi.fn()
  session.subscribe(listener)

  const result = retrace()

  expect.soft(result.state).toEqual({ phase: 'drawing', vertices: [start, end] })
  expect.soft(result.note).toBe('This wall was already there.')
  expect.soft(session.getProject()).toEqual(before)
  expect.soft(listener).not.toHaveBeenCalled()
  expect.soft(session.canRedo()).toBe(true)
  expect.soft(session.redo().status).toBe('applied')
  expect(walls()).toHaveLength(2)
})

it('records no undo step when a retrace adds no wall', () => {
  const { session, walls, retrace } = sessionWithOneWall()

  retrace()
  session.undo()

  expect.soft(walls()).toEqual([])
  expect(session.canUndo()).toBe(false)
})
