import { act } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { flightGhostPrisms, setSiteGradeElevation } from '../../../core'
import {
  armedOneStepOn,
  listenTo,
  planLiveRegion,
  sceneLiveRegion,
} from './porch-steps-changed-while-armed-test-support'
import { eastOf, mountPorchWithGround } from './porch-steps-ghost-test-support'
import { pressOnAddSteps } from './porch-steps-keyboard-test-support'
import {
  aimInScene,
  candidateForSceneAim,
  groundAimAt,
  sceneGhost,
} from './porch-steps-scene-aim-test-support'
import { activeToolName, switchToView } from './porch-steps-test-support'

vi.mock('../../../bridge', async (importOriginal) => {
  const { withStubbedSceneCanvas } = await import('./porch-steps-scene-pane-test-support')
  return withStubbedSceneCanvas(await importOriginal<typeof import('../../../bridge')>())
})

const JUST_OUTSIDE_MM = 20
/** Far below the ground of the mount, so the flight needs more treads. */
const LOWERED_GRADE_MM = -1500

function lowerTheGround({ session }: Pick<ReturnType<typeof mountPorchWithGround>, 'session'>) {
  act(() => void session.dispatch(setSiteGradeElevation(LOWERED_GRADE_MM)))
}

describe('the ghost of "Add steps" when the ground level of the site changes while it shows', () => {
  it('is drawn again on the plan with the treads down to the new ground, in silence', async () => {
    const { mounted, moved } = await armedOneStepOn()
    const treadsBefore = mounted.ghostTreads().length
    const listener = listenTo(planLiveRegion)

    lowerTheGround(mounted)

    expect(mounted.drawnAt(moved).derived.treads.length).toBeGreaterThan(treadsBefore)
    mounted.expectGhostToShow(mounted.drawnAt(moved))
    expect(listener.spoken()).toEqual([])
    expect(activeToolName()).toBe('Add steps')
  })

  it('is drawn again in the 3D-only view down to the new ground, in silence', async () => {
    const mounted = mountPorchWithGround(undefined, { scenePane: true })
    await switchToView('preview')
    await pressOnAddSteps('{Enter}')
    const aim = groundAimAt(mounted, eastOf(JUST_OUTSIDE_MM))
    aimInScene(mounted, aim)
    const listener = listenTo(sceneLiveRegion)

    lowerTheGround(mounted)

    const candidate = candidateForSceneAim(mounted, aim)
    expect(sceneGhost(mounted)).toMatchObject({
      prisms: flightGhostPrisms(candidate, mounted.context()),
      snapped: true,
    })
    expect(listener.spoken()).toEqual([])
  })
})
