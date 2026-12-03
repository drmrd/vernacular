import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import type { PointerEvent } from 'react'
import { createEditorSession } from '../../session/testing'
import { addFloor, addWall, createEmptyProject } from '../../core'
import { useWallDrawing } from './wall-drawing-test-support'
import { screenToWorld } from './viewport'

afterEach(cleanup)

const VIEWPORT = { scale: 1 }
const CANVAS_SIDE_PX = 800
const EXISTING_START = { x: 400, y: 100 }
const EXISTING_END = { x: 700, y: 100 }
const BELOW_EXISTING_START = { x: 400, y: 400 }
const UNRELATED_START = { x: 100, y: 600 }
const UNRELATED_END = { x: 300, y: 600 }
const HOVER_POINT = { x: 600, y: 500 }
const ONE_WALL = 1
const TWO_WALLS = 2

interface ScreenPoint {
  x: number
  y: number
}

function buildCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = CANVAS_SIDE_PX
  canvas.height = CANVAS_SIDE_PX
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, CANVAS_SIDE_PX, CANVAS_SIDE_PX)
  return canvas
}

function worldAt(at: ScreenPoint) {
  return screenToWorld(at, VIEWPORT)
}

// The real wall tool hook on a real session whose only floor already holds one wall.
function openFloorWithExistingWall() {
  const session = createEditorSession(
    createEmptyProject({ name: 'Test', units: 'metric', period: 'modern', appVersion: '0.0.0' }),
  )
  session.dispatch(addFloor('Ground'))
  const groundId = session.getProject().floors[0]!.id
  const addGroundWall = (start: ScreenPoint, end: ScreenPoint): void => {
    session.dispatch(addWall(groundId, worldAt(start), worldAt(end)))
  }
  addGroundWall(EXISTING_START, EXISTING_END)
  const interaction = renderHook(() =>
    useWallDrawing({
      session,
      walls: [],
      tool: 'draw-wall',
      viewport: VIEWPORT,
      activeFloorId: groundId,
    }),
  )
  const canvas = buildCanvas()
  const pointerAt = (at: ScreenPoint) =>
    ({
      clientX: at.x,
      clientY: at.y,
      currentTarget: canvas,
    }) as unknown as PointerEvent<HTMLCanvasElement>
  return {
    addGroundWall,
    dropCorner(at: ScreenPoint, report?: (note: string | undefined) => void): void {
      act(() => interaction.result.current.interaction.onPointerDown(pointerAt(at), report))
    },
    pressBackspace(): void {
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace' }))
      })
    },
    drawFromCorner() {
      act(() => interaction.result.current.interaction.onPointerMove(pointerAt(HOVER_POINT)))
      return interaction.result.current.interaction.preview?.start
    },
    walls: () => session.getProject().floors[0]!.walls,
  }
}

describe('usePlanInteraction when a drawn segment lies on an existing wall', () => {
  it('steps the draw-from corner back on Backspace without undoing an unrelated change', () => {
    const run = openFloorWithExistingWall()
    run.addGroundWall(UNRELATED_START, UNRELATED_END)
    const wallsBefore = run.walls()
    run.dropCorner(EXISTING_START)
    run.dropCorner(EXISTING_END)
    expect(run.walls()).toEqual(wallsBefore)

    run.pressBackspace()

    expect.soft(run.walls()).toEqual(wallsBefore)
    expect(run.drawFromCorner()).toEqual(worldAt(EXISTING_START))
  })

  it('steps back over the added-nothing segment before undoing the wall drawn ahead of it', () => {
    const run = openFloorWithExistingWall()
    run.dropCorner(BELOW_EXISTING_START)
    run.dropCorner(EXISTING_START)
    run.dropCorner(EXISTING_END)
    expect(run.walls()).toHaveLength(TWO_WALLS)

    run.pressBackspace()

    expect.soft(run.walls()).toHaveLength(TWO_WALLS)
    expect.soft(run.drawFromCorner()).toEqual(worldAt(EXISTING_START))

    run.pressBackspace()

    expect.soft(run.walls()).toHaveLength(ONE_WALL)
    expect(run.drawFromCorner()).toEqual(worldAt(BELOW_EXISTING_START))
  })

  it('reports that the wall was already there for a click that adds nothing', () => {
    const run = openFloorWithExistingWall()
    const report = vi.fn()
    run.dropCorner(EXISTING_START)

    run.dropCorner(EXISTING_END, report)

    expect.soft(run.walls()).toHaveLength(ONE_WALL)
    expect(report).toHaveBeenLastCalledWith('This wall was already there.')
  })
})
