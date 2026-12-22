import { act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Point } from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import type { ViewMode } from '../../viewport/view-mode'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import { mountPorchWithGround } from './porch-steps-ghost-test-support'
import {
  ghostAt,
  ghostSentence,
  pressOnAddSteps,
  startingPoint,
} from './porch-steps-keyboard-test-support'
import { sceneStatusText } from './porch-steps-scene-pane-test-support'
import { switchToView } from './porch-steps-test-support'

vi.mock('../../../bridge', async (importOriginal) => {
  const { withStubbedSceneCanvas: stubbed } = await import('./porch-steps-scene-pane-test-support')
  return stubbed(await importOriginal<typeof import('../../../bridge')>())
})

const PLAN_SOUTH: Point = { x: 0, y: -1 }
const PLAN_EAST: Point = { x: 1, y: 0 }

/** What the user hears after a key: the 3D pane speaks it when the plan is hidden, the plan otherwise. */
const SPOKEN: Readonly<Record<ViewMode, () => string>> = {
  preview: sceneStatusText,
  split: liveRegionText,
  plan: liveRegionText,
}

/**
 * The porch with the ground under it and the 3D pane beside the tools, "Add steps" armed by the
 * keyboard in `mode` while the camera looks along `forward` in plan. The starting place is on the
 * west side, so only a step to plan north or south changes the position the ghost speaks.
 */
async function armedWithTheCameraLooking(mode: ViewMode, forward: Point) {
  const mounted = mountPorchWithGround(undefined, { scenePane: true })
  await switchToView(mode)
  act(() => mounted.scenePlacement().setViewForward(forward))
  await pressOnAddSteps('{Enter}')
  return mounted
}

type Armed = Awaited<ReturnType<typeof armedWithTheCameraLooking>>

/** What the ghost says for the starting place moved one step north or south, and the other way. */
function sentencesAfterAStepNorthAndSouth(mounted: Armed) {
  const start = startingPoint(mounted)
  const after = (dy: number) => {
    const ghost = ghostAt(mounted, { x: start.x, y: start.y + dy })
    return ghostSentence(ghost.name, ghost.position)
  }
  const sentences = { north: after(CANDIDATE_STEP_MM), south: after(-CANDIDATE_STEP_MM) }
  expect(sentences.north).not.toBe(sentences.south)
  return sentences
}

describe('the arrow keys that move the ghost of "Add steps", with the camera turned', () => {
  it('move it away from the camera for ArrowUp in the 3D-only view, which is plan south when the camera looks south', async () => {
    const mounted = await armedWithTheCameraLooking('preview', PLAN_SOUTH)
    const { south } = sentencesAfterAStepNorthAndSouth(mounted)

    await userEvent.keyboard('{ArrowUp}')

    expect(SPOKEN.preview()).toBe(south)
    expect(mounted.dispatched()).toEqual([])
  })

  it('move it to the camera right for ArrowRight in the 3D-only view, which is plan south when the camera looks east', async () => {
    const mounted = await armedWithTheCameraLooking('preview', PLAN_EAST)
    const { south } = sentencesAfterAStepNorthAndSouth(mounted)

    await userEvent.keyboard('{ArrowRight}')

    expect(SPOKEN.preview()).toBe(south)
  })

  it('follow the plan in the split view whichever way the camera looks, where ArrowUp is plan north', async () => {
    const mounted = await armedWithTheCameraLooking('split', PLAN_SOUTH)
    const { north } = sentencesAfterAStepNorthAndSouth(mounted)

    await userEvent.keyboard('{ArrowUp}')

    expect(SPOKEN.split()).toBe(north)
  })
})
