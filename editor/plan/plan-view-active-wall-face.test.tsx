import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createWall } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { rectangleWalls } from '../elements/roof/roof-tool-test-support'
import { recordingContext } from './draw-plan-test-fixtures'
import { PLAN_INK_OVERLAY_WIDTH } from './plan-ink'
import { OPEN_FLOOR, STACK_ID, mountStory, stackOf } from './selection-turn-test-support'

// The brass line along the wall that a paint would go onto; the selection color is another brass.
// A selected wall also gets an accent mark beside its face, but that is a fill and no stroke.
const ACCENT_COLOR = '#b5894a'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

/** The strokes of the last drawing of the plan, which starts at the last clearRect. */
function strokesOfLastDraw(recorder: ReturnType<typeof recordingContext>) {
  const strokes: (typeof recorder.strokes)[number][] = []
  let strokeIndex = 0
  for (const op of recorder.ops) {
    if (op === 'clearRect') strokes.length = 0
    if (op === 'stroke') {
      strokes.push(recorder.strokes[strokeIndex]!)
      strokeIndex += 1
    }
  }
  return strokes
}

function activeFaceLines(recorder: ReturnType<typeof recordingContext>) {
  return strokesOfLastDraw(recorder).filter(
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
