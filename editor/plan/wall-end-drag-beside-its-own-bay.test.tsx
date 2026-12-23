import { act, cleanup, renderHook } from '@testing-library/react'
import type { PointerEvent, ReactNode } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_METRIC_PREFERENCES, type Bay, type Point, type Project } from '../../core'
import {
  expectPoint,
  houseFloor,
  houseProject,
  SAMPLE_BAY_CENTER_CORNERS,
  southBay,
} from '../../core/bay/bay-house-test-support'
import { sampleBowBay } from '../../core/bay/bay-test-support'
import { createEditorSession } from '../../session/testing'
import { SnapPreferencesProvider } from './snap-preferences-provider'
import { createSnapPreferencesStore } from './snap-preferences-store'
import { useWallEditing } from './use-wall-editing'
import { worldToScreen, type Viewport } from './viewport'

afterEach(cleanup)

const VIEWPORT: Viewport = { scale: 0.08 }
const SOUTH_END: Point = { x: 8000, y: 0 }

const canvas = document.createElement('canvas')
canvas.width = 800
canvas.height = 600
canvas.getBoundingClientRect = () => new DOMRect(0, 0, 800, 600)
canvas.setPointerCapture = () => {}
canvas.releasePointerCapture = () => {}
canvas.hasPointerCapture = () => true

function pointerAt(world: Point): PointerEvent<HTMLCanvasElement> {
  const screen = worldToScreen(world, VIEWPORT)
  return {
    clientX: screen.x,
    clientY: screen.y,
    button: 0,
    buttons: 1,
    altKey: false,
    pointerId: 1,
    currentTarget: canvas,
  } as unknown as PointerEvent<HTMLCanvasElement>
}

function southEndOf(project: Project): Point {
  return project.floors[0]!.walls.find((wall) => wall.id === 'south')!.end
}

function toWholeMillimeters({ x, y }: Point): Point {
  return { x: Math.round(x), y: Math.round(y) }
}

/**
 * The drag of the east end of the south wall of an invented house with these bays, under the
 * default snapping unless it is turned off, with the walls read from the session at each render as the plan reads them.
 */
function pressSouthEnd(bays: readonly Bay[], { snapping = true } = {}) {
  const session = createEditorSession(houseProject(houseFloor(bays)))
  const snapStore = createSnapPreferencesStore()
  snapStore.setEnabled(snapping)
  const wrapper = ({ children }: { children: ReactNode }) => (
    <SnapPreferencesProvider store={snapStore}>{children}</SnapPreferencesProvider>
  )
  const hook = renderHook(
    () => {
      const { walls } = session.getSceneGraph()
      return useWallEditing({
        session,
        selectedWall: walls.find((wall) => wall.id === 'wall:south')!,
        walls,
        viewport: VIEWPORT,
        preferences: DEFAULT_METRIC_PREFERENCES,
        scope: { tool: 'select', activeFloorId: 'ground' },
      })
    },
    { wrapper },
  )
  act(() => void hook.result.current.onPointerDown(pointerAt(SOUTH_END)))
  const releaseExactlyAt = (point: Point): Point => {
    act(() => void hook.result.current.onPointerUp(pointerAt(point)))
    return southEndOf(session.getCommittedProject())
  }
  return {
    walls: () => session.getSceneGraph().walls,
    moveTo(point: Point): Point {
      act(() => void hook.result.current.onPointerMove(pointerAt(point)))
      return toWholeMillimeters(southEndOf(session.getProject()))
    },
    releaseAt(point: Point): Point {
      return toWholeMillimeters(releaseExactlyAt(point))
    },
    releaseExactlyAt,
  }
}

describe('a drag of the end of a wall that carries a bay', () => {
  const BESIDE_THE_BAY: Point = { x: 7600, y: -1500 }
  const ON_THE_WALL_LINE: Point = { x: 7600, y: 0 }

  it.each([
    ['a bow window', sampleBowBay({ side: 'negative' })],
    ['a bay canted at 30 degrees', southBay({ sideAngle: 30 })],
  ])(
    'takes no snap from the facets of %s, so a still pointer holds one end and release stores it',
    (_name, bay) => {
      const drag = pressSouthEnd([bay])

      const shown = [BESIDE_THE_BAY, BESIDE_THE_BAY, BESIDE_THE_BAY].map((at) => drag.moveTo(at))

      expect(shown).toEqual([ON_THE_WALL_LINE, ON_THE_WALL_LINE, ON_THE_WALL_LINE])
      expect(drag.releaseAt(BESIDE_THE_BAY)).toEqual(ON_THE_WALL_LINE)
    },
  )

  it('keeps an end released 0.5 mm from a corner of its own bay where it was released', () => {
    const drag = pressSouthEnd([southBay()], { snapping: false })
    const [, , , bayEastCorner] = SAMPLE_BAY_CENTER_CORNERS
    const besideTheCorner = { x: bayEastCorner!.x + 0.4, y: bayEastCorner!.y + 0.3 }

    expectPoint(drag.releaseExactlyAt(besideTheCorner), besideTheCorner)
  })

  it('still snaps to a corner of a facet of a bay on another wall', () => {
    const eastBow = sampleBowBay({
      id: 'bay-2',
      hostWallId: 'east',
      position: 3000,
      side: 'negative',
    })
    const drag = pressSouthEnd([sampleBowBay({ side: 'negative' }), eastBow])
    const facet = drag
      .walls()
      .find((wall) => wall.hostWallId === 'east' && wall.path.kind === 'line')
    if (facet?.path.kind !== 'line') throw new Error('expected a straight facet on the east wall')
    const corner = { x: Math.round(facet.path.end.x), y: Math.round(facet.path.end.y) }
    const nearTheCorner = { x: corner.x + 40, y: corner.y + 30 }

    const shown = [nearTheCorner, nearTheCorner].map((at) => drag.moveTo(at))

    expect(shown).toEqual([corner, corner])
    expect(drag.releaseAt(nearTheCorner)).toEqual(corner)
  })
})
