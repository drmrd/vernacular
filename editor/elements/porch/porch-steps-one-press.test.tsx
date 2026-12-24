import { act, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import { planNotice } from '../roof/roof-tool-test-support'
import {
  eastOf,
  holdOnAddSteps,
  mountPorchWithGround,
  ON_THE_SOUTH_SIDE,
} from './porch-steps-ghost-test-support'
import { pressOnAddSteps } from './porch-steps-keyboard-test-support'
import { aimInScene, groundAimAt, heldPlacement } from './porch-steps-scene-aim-test-support'
import { sceneNoticeText } from './porch-steps-scene-pane-test-support'
import {
  activeToolName,
  addStepsButton,
  clickAddSteps,
  frontPorch,
  switchToView,
} from './porch-steps-test-support'

vi.mock('../../../bridge', async (importOriginal) => {
  const { withStubbedSceneCanvas } = await import('./porch-steps-scene-pane-test-support')
  return withStubbedSceneCanvas(await importOriginal<typeof import('../../../bridge')>())
})

// Each pair of presses runs inside one `act`, so nothing renders between the first and the second.
// The south side has room for several flights. The second press goes where core accepts one more, so
// the count alone shows a second press that got through. Enter has one ghost and so one place; there
// the notice is what shows a second dispatch.
const FURTHER_ALONG_THE_SOUTH_SIDE = { ...ON_THE_SOUTH_SIDE, x: 3000 }

const porchWithNoSteps = () => ({ ...frontPorch(), steps: [] })
const JUST_OUTSIDE_MM = 20

function expectNoGhost(mounted: ReturnType<typeof mountPorchWithGround>): void {
  expect(mounted.ghostTreads()).toEqual([])
  expect(mounted.ghostLines()).toEqual([])
}

describe('one press of the armed placement', () => {
  it('adds one flight for a double click on the plan', async () => {
    const mounted = mountPorchWithGround(porchWithNoSteps())
    await clickAddSteps()
    mounted.moveTo(ON_THE_SOUTH_SIDE)

    act(() => {
      mounted.pressAt(ON_THE_SOUTH_SIDE)
      mounted.pressAt(FURTHER_ALONG_THE_SOUTH_SIDE)
    })

    expect(mounted.current().steps).toHaveLength(1)
    expect(activeToolName()).toBe('Select')
    expect(planNotice()).toBeNull()
  })

  it('adds one flight for two captured clicks in Walk', async () => {
    const mounted = mountPorchWithGround(porchWithNoSteps(), { scenePane: true })
    await switchToView('preview')
    await clickAddSteps()
    const aim = groundAimAt(mounted, ON_THE_SOUTH_SIDE)
    const further = groundAimAt(mounted, FURTHER_ALONG_THE_SOUTH_SIDE)
    const placement = heldPlacement(mounted)

    act(() => {
      placement.onPlace(aim)
      placement.onPlace(further)
    })

    expect(mounted.current().steps).toHaveLength(1)
    expect(activeToolName()).toBe('Select')
    expect(sceneNoticeText()).toBeNull()
  })

  it('adds one flight for Enter pressed twice, and the second does not arm again', async () => {
    const mounted = mountPorchWithGround(porchWithNoSteps())
    await pressOnAddSteps('{Enter}')

    act(() => {
      holdOnAddSteps('Enter', 1)
      holdOnAddSteps('Enter', 1)
    })

    expect(mounted.current().steps).toHaveLength(1)
    expect(activeToolName()).toBe('Select')
    expect(planNotice()).toBeNull()
  })
})

describe('what arrives in the same tick after the press that added the flight', () => {
  it('leaves no ghost for an aim in the 3D pane', async () => {
    const mounted = mountPorchWithGround(porchWithNoSteps())
    await clickAddSteps()
    await switchToView('split')
    const aim = groundAimAt(mounted, ON_THE_SOUTH_SIDE)
    aimInScene(mounted, aim)
    const placement = heldPlacement(mounted)

    act(() => {
      placement.onPlace(aim)
      placement.onAim(aim)
    })

    expectNoGhost(mounted)
    expect(activeToolName()).toBe('Select')
  })

  it('leaves no ghost for a pointer move on the plan', async () => {
    const mounted = mountPorchWithGround(porchWithNoSteps())
    await clickAddSteps()
    mounted.moveTo(ON_THE_SOUTH_SIDE)

    act(() => {
      mounted.pressAt(ON_THE_SOUTH_SIDE)
      mounted.moveTo(eastOf(JUST_OUTSIDE_MM))
    })

    expectNoGhost(mounted)
    expect(activeToolName()).toBe('Select')
  })

  it('leaves no ghost, and what was said, for an arrow key', async () => {
    const mounted = mountPorchWithGround(porchWithNoSteps())
    await pressOnAddSteps('{Enter}')

    act(() => {
      holdOnAddSteps('Enter', 1)
      fireEvent.keyDown(addStepsButton(), { key: 'ArrowRight', code: 'ArrowRight' })
    })

    expectNoGhost(mounted)
    expect(liveRegionText()).toBe('Steps added')
  })
})
