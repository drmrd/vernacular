import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { assignSurfaceTreatment } from '../../core'
import {
  GROUND,
  cladding,
  projectOf,
  storyPaint,
} from '../../core/scene/opening-stones-test-support'
import { mountRoofTool } from '../elements/roof/roof-tool-test-support'
import { recordingContext } from './draw-plan-test-fixtures'
import { SILL_OUTLINE, strokedPaths, strokesThrough } from './opening-sill-test-support'
import { PLAN_INK_WIDTH } from './plan-ink'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

/** The plan over an invented house with one window in the south wall, under a clapboard story. */
function mountPlanOverAClapboardHouse() {
  const recorder = recordingContext()
  // The recorder stands in for the 2D context jsdom lacks; getContext's overloads need the cast.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(recorder.ctx as never)
  const plan = mountRoofTool({ project: projectOf({ paint: storyPaint(cladding('clapboard')) }) })
  return {
    cladStory(patternId: string): void {
      const story = { kind: 'story-exterior', floorId: GROUND } as const
      act(() => void plan.session.dispatch(assignSurfaceTreatment(story, cladding(patternId))))
    },
    strokes: () => strokedPaths(recorder),
    sills() {
      const outline = SILL_OUTLINE.map((point) => {
        const { clientX, clientY } = plan.clientOf(point)
        return { x: clientX, y: clientY }
      })
      return strokesThrough(strokedPaths(recorder), outline)
    },
  }
}

describe('the plan view draws the stone sill of a window', () => {
  it('follows a change of the story cladding alone, both to stone and back', () => {
    const plan = mountPlanOverAClapboardHouse()
    expect(plan.strokes()).not.toHaveLength(0)
    expect(plan.sills()).toHaveLength(0)

    plan.cladStory('coursed-stone')
    expect(plan.sills()).toEqual([expect.objectContaining({ width: PLAN_INK_WIDTH.annotation })])

    plan.cladStory('clapboard')
    expect(plan.sills()).toHaveLength(0)
  })
})
