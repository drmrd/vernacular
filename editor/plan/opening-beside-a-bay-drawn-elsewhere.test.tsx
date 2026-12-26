import { act, cleanup, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { PointerEvent } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  DEFAULT_METRIC_PREFERENCES,
  OPENING_KIND_ID,
  OPENING_NODE_PREFIX,
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  type Bay,
  type Opening,
  type Project,
} from '../../core'
import { sampleBay } from '../../core/bay/bay-test-support'
import { createEditorSession } from '../../session/testing'
import { renderElementInspector } from '../elements/element-editor-test-support'
import { openingEditor } from '../elements/opening/opening-editor'
import { clickTargetOver } from './click-target-test-support'
import { placementWouldOverlap } from './place-opening'
import { useOpeningEditing } from './use-opening-editing'
import { useOpeningResizing } from './use-opening-resizing'
import { worldToScreen, type Viewport } from './viewport'

afterEach(cleanup)

const FLOOR_ID = 'ground'
const HOST_WALL_ID = 'south'
const DOOR_ID = 'door-1'
const VIEWPORT: Viewport = { scale: 0.125 }

interface ShortenedWall {
  lengthMm: number
  bay: Bay
}

// The bay is stored at 2800 to 5200. Its wall now ends at 4000, so it is drawn at 1450 to 3850.
const SLID_BAY: ShortenedWall = {
  lengthMm: 4000,
  bay: sampleBay({ hostWallId: HOST_WALL_ID }),
}

// The bay is stored at 800 to 3200 and needs 2700 of its wall, which has 2600 left.
const BAY_SET_ASIDE: ShortenedWall = {
  lengthMm: 2600,
  bay: sampleBay({ hostWallId: HOST_WALL_ID, position: 2000 }),
}

function doorAt(position: number, width: number): Opening {
  return createOpening({
    id: DOOR_ID,
    type: 'single-swing-door',
    hostWallId: HOST_WALL_ID,
    position,
    width,
  })
}

function projectOf({ lengthMm, bay }: ShortenedWall, openings: Opening[] = []): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const wall = createWall(
    { x: 0, y: 0 },
    { x: lengthMm, y: 0 },
    { id: HOST_WALL_ID, thickness: 150 },
  )
  const floor = createFloor('Ground', { id: FLOOR_ID, walls: [wall] })
  return { ...project, floors: [{ ...floor, openings, bays: [bay] }] }
}

const canvas = document.createElement('canvas')
canvas.width = 800
canvas.height = 600
canvas.getBoundingClientRect = () => new DOMRect(0, 0, 800, 600)
canvas.setPointerCapture = () => {}
canvas.releasePointerCapture = () => {}
canvas.hasPointerCapture = () => true

function pointerAt(alongWallMm: number): PointerEvent<HTMLCanvasElement> {
  const screenPoint = worldToScreen({ x: alongWallMm, y: 0 }, VIEWPORT)
  return {
    clientX: screenPoint.x,
    clientY: screenPoint.y,
    button: 0,
    altKey: false,
    pointerId: 1,
    currentTarget: canvas,
  } as unknown as PointerEvent<HTMLCanvasElement>
}

type DragHook = typeof useOpeningEditing | typeof useOpeningResizing

/** The door after a drag along the wall, with the hook that moves it or the one that resizes it. */
function doorAfterDrag(
  place: ShortenedWall,
  door: Opening,
  drag: { hook: DragHook; from: number; to: number },
): Opening | undefined {
  const session = createEditorSession(projectOf(place, [door]))
  const graph = session.getSceneGraph()
  const selectedOpening = graph.openings.find(({ id }) => id === `${OPENING_NODE_PREFIX}${DOOR_ID}`)
  if (selectedOpening === undefined) throw new Error('The scene has a node for the door')
  const { result } = renderHook(() =>
    drag.hook({
      session,
      graph,
      selectedOpening,
      clickTargetAt: clickTargetOver(graph, VIEWPORT),
      viewport: VIEWPORT,
      preferences: DEFAULT_METRIC_PREFERENCES,
      scope: { tool: 'select', activeFloorId: FLOOR_ID },
    }),
  )

  act(() => void result.current.onPointerDown(pointerAt(drag.from)))
  act(() => result.current.onPointerUp(pointerAt(drag.to)))

  return session.getProject().floors[0]?.openings[0]
}

async function doorAfterTyping(place: ShortenedWall, door: Opening, meters: string) {
  const user = userEvent.setup()
  const { session } = renderElementInspector(openingEditor, {
    project: projectOf(place, [door]),
    element: { kind: OPENING_KIND_ID, id: DOOR_ID },
  })
  const field = screen.getByLabelText('Width')
  await user.clear(field)
  await user.type(field, `${meters}{Enter}`)
  return session.getProject().floors[0]?.openings[0]
}

describe('an opening beside a bay that slid along its shortened wall', () => {
  const project = projectOf(SLID_BAY)

  it('cannot be placed where the bay is drawn', () => {
    expect(placementWouldOverlap(project, FLOOR_ID, doorAt(2000, 900))).toBe(true)
  })

  it('can be placed where the bay is stored and is not drawn', () => {
    expect(placementWouldOverlap(project, FLOOR_ID, doorAt(3920, 100))).toBe(false)
  })

  it('stops at the bay as it is drawn when it is dragged', () => {
    const drag = { hook: useOpeningEditing, from: 700, to: 2500 }

    expect(doorAfterDrag(SLID_BAY, doorAt(700, 900), drag)?.position).toBe(1000)
  })

  it('stops at the bay as it is drawn when its jamb is dragged', () => {
    const drag = { hook: useOpeningResizing, from: 1150, to: 2500 }

    expect(doorAfterDrag(SLID_BAY, doorAt(700, 900), drag)?.width).toBe(1200)
  })

  it('slides clear of the bay as it is drawn when a width is typed', async () => {
    // The bay is drawn from 1450, so the middle of a door 1200 wide can be at 850 at most.
    const door = await doorAfterTyping(SLID_BAY, doorAt(900, 900), '1.2')

    expect([door?.width, door?.position]).toEqual([1200, 850])
  })
})

describe('an opening on the wall of a bay that is set aside', () => {
  it('can be placed where the bay is stored', () => {
    expect(placementWouldOverlap(projectOf(BAY_SET_ASIDE), FLOOR_ID, doorAt(1500, 900))).toBe(false)
  })

  it('is dragged past the place where the bay is stored', () => {
    const drag = { hook: useOpeningEditing, from: 400, to: 1600 }

    expect(doorAfterDrag(BAY_SET_ASIDE, doorAt(400, 400), drag)?.position).toBe(1600)
  })

  it('has its jamb dragged past the place where the bay is stored', () => {
    const drag = { hook: useOpeningResizing, from: 600, to: 1600 }

    expect(doorAfterDrag(BAY_SET_ASIDE, doorAt(400, 400), drag)?.width).toBe(1400)
  })

  it('grows past the place where the bay is stored when a width is typed', async () => {
    const door = await doorAfterTyping(BAY_SET_ASIDE, doorAt(700, 100), '1.2')

    expect(door?.width).toBeCloseTo(1200)
  })
})
