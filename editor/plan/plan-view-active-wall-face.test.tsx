import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createWall, exteriorRegionRef, type SurfaceRef } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import {
  EAST_MM,
  GROUND_FLOOR_ID,
  NORTH_MM,
  WALL_THICKNESS_MM,
  rectangleWalls,
} from '../elements/roof/roof-tool-test-support'
import { markedAt } from './cladding-on-the-plan-test-support'
import { recordingContext } from './draw-plan-test-fixtures'
import { lastDrawingOf, viewportOf } from './live-cladding-test-support'
import { PLAN_INK_OVERLAY_WIDTH } from './plan-ink'
import { OPEN_FLOOR, STACK_ID, mountStory, stackOf } from './selection-turn-test-support'
import { strokedPaths } from './stroked-paths-test-support'

// The brass line along the wall that a paint would go onto; the selection color is another brass.
// A selected wall also gets an accent mark beside its face, but that is a fill and no stroke.
const ACCENT_COLOR = '#b5894a'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function activeFaceLines(recorder: ReturnType<typeof recordingContext>) {
  return strokedPaths(recorder).filter(
    (stroke) => stroke.style === ACCENT_COLOR && stroke.width === PLAN_INK_OVERLAY_WIDTH,
  )
}

function mountPlanOverAHouseWithAStack() {
  const recorder = recordingContext()
  // The recorder stands in for the 2D context jsdom lacks; getContext's overloads need the cast.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(recorder.ctx as never)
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

    act(() => story.selection.setSelection([elementRefOf('wall:partition')]))
    expect(activeFaceLines(recorder)).toHaveLength(1)

    story.select(STACK_ID)
    expect(activeFaceLines(recorder)).toHaveLength(0)
  })
})

// The middle of the mark beside an outer wall, 4.25 to 6.25 px past its face, on the screen.
const MARK_MIDDLE_PX = 5.25

/** The outer walls, by the side of the house, that a brass strip runs beside in the last drawing. */
function markedOuterWalls({ story, recorder }: ReturnType<typeof mountPlanOverAHouseWithAStack>) {
  const viewport = viewportOf(story)
  const out = WALL_THICKNESS_MM / 2 + MARK_MIDDLE_PX / viewport.scale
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
