import { fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { startingFlightPlace } from '../../../core'
import type { ViewMode } from '../../viewport/view-mode'
import { mountPorchWithGround } from './porch-steps-ghost-test-support'
import { pressOnAddSteps } from './porch-steps-keyboard-test-support'
import {
  frontPorchWithAFlightOnEveryOpenSide,
  frontPorchWithNoRoomForAFlight,
} from './porch-steps-room-test-support'
import {
  activeToolName,
  addStepsButton,
  clickAddSteps,
  switchToView,
} from './porch-steps-test-support'

vi.mock('../../../bridge', async (importOriginal) => {
  const { withStubbedSceneCanvas } = await import('./porch-steps-scene-pane-test-support')
  return withStubbedSceneCanvas(await importOriginal<typeof import('../../../bridge')>())
})

const VIEWS: readonly ViewMode[] = ['plan', 'split', 'preview']
const KEYBOARD_CLICK = { detail: 0 }

async function mountIn(view: ViewMode) {
  const mounted = mountPorchWithGround(undefined, { scenePane: true })
  await switchToView(view)
  return mounted
}

describe.each(VIEWS)('"Add steps" in the %s view', (view) => {
  it('adds no flight when pressed with the pointer, whichever view shows', async () => {
    const mounted = await mountIn(view)

    await clickAddSteps()

    expect(mounted.dispatched()).toEqual([])
    expect(mounted.storedPorch()).toStrictEqual(mounted.porch)
  })

  it.each([
    ['Enter', '{Enter}'],
    ['Space', ' '],
  ])('adds no flight when pressed with %s, whichever view shows', async (_key, keys) => {
    const mounted = await mountIn(view)

    await pressOnAddSteps(keys)

    expect(mounted.dispatched()).toEqual([])
    expect(mounted.storedPorch()).toStrictEqual(mounted.porch)
    expect(activeToolName()).toBe('Add steps')
  })

  it('adds no flight when a keyboard click reaches the button while the placement is armed', async () => {
    const mounted = await mountIn(view)
    await clickAddSteps()

    fireEvent.click(addStepsButton(), KEYBOARD_CLICK)

    expect(mounted.dispatched()).toEqual([])
    expect(activeToolName()).toBe('Add steps')
  })
})

describe('the availability of "Add steps"', () => {
  it.each(VIEWS)('follows the starting place of the porch in the %s view', async (view) => {
    const withRoom = await mountIn(view)
    expect(startingFlightPlace(withRoom.porch)).toBeDefined()
    expect(addStepsButton()).not.toHaveAttribute('aria-disabled', 'true')
  })

  it.each(VIEWS)(
    'is withdrawn with its reason when no side has room, in the %s view',
    async (view) => {
      const mounted = mountPorchWithGround(frontPorchWithNoRoomForAFlight(), { scenePane: true })
      await switchToView(view)

      expect(startingFlightPlace(mounted.porch)).toBeUndefined()
      expect(addStepsButton()).toHaveAttribute('aria-disabled', 'true')
      expect(addStepsButton()).toHaveAccessibleDescription('No open side has room for steps')
    },
  )

  it.each(VIEWS)(
    'stays available when every open side holds a flight but one has room left, in the %s view',
    async (view) => {
      const mounted = mountPorchWithGround(frontPorchWithAFlightOnEveryOpenSide(), {
        scenePane: true,
      })
      await switchToView(view)

      expect(startingFlightPlace(mounted.porch)).toBeDefined()
      expect(addStepsButton()).not.toHaveAttribute('aria-disabled', 'true')
    },
  )
})
