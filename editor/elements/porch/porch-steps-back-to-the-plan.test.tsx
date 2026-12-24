import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Point } from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import { mountPorchWithGround } from './porch-steps-ghost-test-support'
import { ghostAt, pressOnAddSteps, startingPoint } from './porch-steps-keyboard-test-support'
import { clickAddSteps, switchToView } from './porch-steps-test-support'

vi.mock('../../../bridge', async (importOriginal) => {
  const { withStubbedSceneCanvas } = await import('./porch-steps-scene-pane-test-support')
  return withStubbedSceneCanvas(await importOriginal<typeof import('../../../bridge')>())
})

/** The notice drawn over the plan, or null when the plan shows none. */
function planNoticeText(): string | null {
  return document.querySelector('.plan-overlay__refusal')?.textContent ?? null
}

describe('a switch back to the plan from the 3D-only view while "Add steps" is armed', () => {
  it('keeps the ghost where the arrow keys moved it in the 3D-only view, and Enter adds that flight', async () => {
    const mounted = mountPorchWithGround(undefined, { scenePane: true })
    await switchToView('preview')
    await pressOnAddSteps('{Enter}')
    await userEvent.keyboard('{ArrowUp}')
    const start = startingPoint(mounted)
    const moved: Point = { x: start.x, y: start.y + CANDIDATE_STEP_MM }

    await switchToView('plan')

    mounted.expectGhostToShow(mounted.drawnAt(moved))
    expect(planNoticeText()).toBeNull()
    const { flight } = ghostAt(mounted, moved)
    await pressOnAddSteps('{Enter}')
    expect(mounted.dispatched().map((command) => command.type)).toEqual(['floor/add-porch-steps'])
    expect(mounted.current().steps.map(({ position }) => position)).toContain(flight.position)
  })

  it('shows on the plan the starting ghost of the 3D-only view after a pointer arm, before any pointer move', async () => {
    const mounted = mountPorchWithGround(undefined, { scenePane: true })
    await clickAddSteps()
    await switchToView('preview')

    await switchToView('plan')

    mounted.expectGhostToShow(mounted.drawnAt(startingPoint(mounted)))
    expect(planNoticeText()).toBeNull()
    expect(mounted.dispatched()).toEqual([])
  })
})
