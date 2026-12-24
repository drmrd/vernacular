import { act } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { planNotice } from '../roof/roof-tool-test-support'
import {
  holdOnAddSteps,
  mountPorchWithGround,
  ON_THE_SOUTH_SIDE,
} from './porch-steps-ghost-test-support'
import { pressOnAddSteps } from './porch-steps-keyboard-test-support'
import { groundAimAt, heldPlacement } from './porch-steps-scene-aim-test-support'
import { sceneNoticeText } from './porch-steps-scene-pane-test-support'
import { activeToolName, clickAddSteps, frontPorch, switchToView } from './porch-steps-test-support'

vi.mock('../../../bridge', async (importOriginal) => {
  const { withStubbedSceneCanvas } = await import('./porch-steps-scene-pane-test-support')
  return withStubbedSceneCanvas(await importOriginal<typeof import('../../../bridge')>())
})

// Each pair of presses runs inside one `act`, so nothing renders between the first and the second.
// The south side has room for several flights, so a second press that got through would show.
const porchWithNoSteps = () => ({ ...frontPorch(), steps: [] })

describe('one press of the armed placement', () => {
  it('adds one flight for a double click on the plan', async () => {
    const mounted = mountPorchWithGround(porchWithNoSteps())
    await clickAddSteps()
    mounted.moveTo(ON_THE_SOUTH_SIDE)

    act(() => {
      mounted.pressAt(ON_THE_SOUTH_SIDE)
      mounted.pressAt(ON_THE_SOUTH_SIDE)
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
    const placement = heldPlacement(mounted)

    act(() => {
      placement.onPlace(aim)
      placement.onPlace(aim)
    })

    expect(mounted.current().steps).toHaveLength(1)
    expect(activeToolName()).toBe('Select')
    expect(sceneNoticeText()).toBeNull()
  })

  it('adds one flight for Enter pressed twice', async () => {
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
