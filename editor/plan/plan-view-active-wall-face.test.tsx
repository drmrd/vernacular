import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  assignSurfacePaint,
  colorFromHex,
  createWall,
  exteriorRegionRef,
  type SurfaceRef,
} from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import {
  EAST_MM,
  GROUND_FLOOR_ID,
  NORTH_MM,
  WALL_THICKNESS_MM,
  mountRoofTool,
  rectangleWalls,
} from '../elements/roof/roof-tool-test-support'
import { ACCENT_HEX, markedAt } from './cladding-on-the-plan-test-support'
import { recordingContext } from './draw-plan-test-fixtures'
import { lastDrawingOf, viewportOf } from './live-cladding-test-support'
import { PLAN_INK_OVERLAY_WIDTH } from './plan-ink'
import { recordThePaint } from './record-the-paint-test-support'
import { OPEN_FLOOR, STACK_ID, mountStory, stackOf } from './selection-turn-test-support'
import { strokedPaths } from './stroked-paths-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

/**
 * The brass lines along the wall that a paint would go onto; the selection color is another brass.
 * A selected wall also gets an accent mark beside its face, but that is a fill and no stroke.
 */
function activeFaceLines(recorder: ReturnType<typeof recordingContext>) {
  return strokedPaths(recorder).filter(
    (stroke) => stroke.style === ACCENT_HEX && stroke.width === PLAN_INK_OVERLAY_WIDTH,
  )
}

function mountPlanOverAHouseWithAStack() {
  const recorder = recordingContext()
  // The recorder stands in for the 2D context of the plan, which jsdom lacks. The swatch of a
  // masonry choice in the inspector of a stack is a canvas too: it gets no context, as in jsdom,
  // and paints nothing. getContext's overloads need the cast.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement,
  ) {
    return (this.getAttribute('aria-label') === 'Floor plan' ? recorder.ctx : null) as never
  })
  // A wall inside the house, from the middle of the south wall to the middle of the north one.
  const partition = createWall(
    { x: 4000, y: 0 },
    { x: 4000, y: 6000 },
    { id: 'partition', thickness: 114 },
  )
  const story = mountStory({
    walls: [...rectangleWalls(), partition],
    stacks: [stackOf(STACK_ID, OPEN_FLOOR, 0)],
  })
  return { story, recorder }
}

describe('the plan view marks the face of a wall that a paint would go onto', () => {
  it('draws the active face line for a selected wall and stops once a chimney stack is selected', () => {
    const { story, recorder } = mountPlanOverAHouseWithAStack()
    expect(activeFaceLines(recorder)).toHaveLength(0)
    // A side with a finish of its own is the target of its selected wall, not the walls of a room.
    const side: SurfaceRef = { kind: 'wall-face', wallId: 'partition', side: 'left' }
    act(() => {
      story.session.dispatch(assignSurfacePaint(side, colorFromHex('#8a9a5b')))
    })

    act(() => story.selection.setSelection([elementRefOf('wall:partition')]))
    expect(activeFaceLines(recorder)).toHaveLength(1)

    story.select(STACK_ID)
    expect(activeFaceLines(recorder)).toHaveLength(0)
  })
})

// The middle of the mark beside an outer wall, 4.25 to 6.25 px past its face, on the screen.
const MARK_MIDDLE_PX = 5.25
// Past the reach of that mark, where only the heavier mark of a highlighted face lies.
const HEAVY_MARK_ONLY_PX = 6.75

/** The outer walls, by the side of the house, that a brass strip runs beside in the last drawing. */
function markedOuterWalls({
  story,
  recorder,
  pastFacePx = MARK_MIDDLE_PX,
}: {
  story: Parameters<typeof viewportOf>[0]
  recorder: ReturnType<typeof recordingContext>
  pastFacePx?: number
}) {
  const viewport = viewportOf(story)
  const out = WALL_THICKNESS_MM / 2 + pastFacePx / viewport.scale
  const places = {
    south: { x: 2000, y: -out },
    east: { x: EAST_MM + out, y: 3000 },
    north: { x: 2000, y: NORTH_MM + out },
    west: { x: -out, y: 3000 },
  }
  return markedAt(lastDrawingOf(recorder), places, viewport)
}

const drawingsOf = (recorder: ReturnType<typeof recordingContext>): number =>
  recorder.ops.filter((op) => op === 'clearRect').length

describe('the plan view marks the outdoor faces that a cladding choice reaches', () => {
  it('marks the face of an active exterior region and draws no line along its wall', () => {
    const plan = mountPlanOverAHouseWithAStack()
    expect(markedOuterWalls(plan)).toEqual([])

    plan.story.activateSurface(exteriorRegionRef('wall-0', 'right'))

    expect(markedOuterWalls(plan)).toEqual(['south'])
    expect(activeFaceLines(plan.recorder)).toHaveLength(0)
  })

  it('marks the outdoor face of the selected wall heavily while the pointer is over it', () => {
    const recorder = recordThePaint()
    const plan = { story: mountRoofTool(), recorder, pastFacePx: HEAVY_MARK_ONLY_PX }
    act(() => plan.story.selection.setSelection([elementRefOf('wall:wall-0')]))
    expect(markedOuterWalls(plan)).toEqual([])

    plan.story.moveTo({ x: 2000, y: -WALL_THICKNESS_MM / 2 })

    expect(markedOuterWalls(plan)).toEqual(['south'])
  })

  it('draws nothing anew while the pointer moves along the face that it has highlighted', () => {
    const recorder = recordThePaint()
    const story = mountRoofTool()
    act(() => story.selection.setSelection([elementRefOf('wall:wall-0')]))
    story.moveTo({ x: 2000, y: -WALL_THICKNESS_MM / 2 })
    const drawings = drawingsOf(recorder)

    story.moveTo({ x: 2100, y: -WALL_THICKNESS_MM / 2 })
    expect(drawingsOf(recorder)).toBe(drawings)

    // The inner side is another highlight, so the pointer above was not simply unheard.
    story.moveTo({ x: 2100, y: WALL_THICKNESS_MM / 2 })
    expect(drawingsOf(recorder)).toBeGreaterThan(drawings)
  })

  it('marks every outdoor face for the active story', () => {
    const plan = mountPlanOverAHouseWithAStack()

    plan.story.activateSurface({ kind: 'story-exterior', floorId: GROUND_FLOOR_ID })

    expect(markedOuterWalls(plan)).toEqual(['south', 'east', 'north', 'west'])
    expect(activeFaceLines(plan.recorder)).toHaveLength(0)
  })

  it('marks no face and draws nothing anew for an active roof plane', () => {
    const plan = mountPlanOverAHouseWithAStack()
    const drawings = drawingsOf(plan.recorder)

    plan.story.activateSurface({ kind: 'roof-plane', roofId: 'roof-1' })

    expect(drawingsOf(plan.recorder)).toBe(drawings)
    expect(markedOuterWalls(plan)).toEqual([])

    // A wall side does reach the plan from the same place, so the silence above is the plan's.
    const partition: SurfaceRef = { kind: 'wall-face', wallId: 'partition', side: 'left' }
    plan.story.activateSurface(partition)

    expect(activeFaceLines(plan.recorder)).toHaveLength(1)
  })
})
