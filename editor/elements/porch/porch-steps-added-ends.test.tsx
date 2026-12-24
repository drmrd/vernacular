import { act, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { removePorchSteps, type Point } from '../../../core'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import { GROUND_FLOOR_ID } from '../roof/roof-tool-test-support'
import { FAR_EDGE_600_OUT, FAR_EDGE_HANDLE } from './porch-handles-test-support'
import { addStepsButton, clickAddSteps, mountSelectedPorch } from './porch-steps-test-support'
import { EAST_OUT } from './porch-tool-test-support'

afterEach(cleanup)

const SELECTED_PORCH = /^Selected Porch 1/
/** A press 20 mm outside the edge opposite the wall, at x = 2000. */
const BESIDE_FAR_EDGE: Point = { x: 2000, y: EAST_OUT.y - 20 }

async function mountWithStepsAdded() {
  const mounted = mountSelectedPorch()
  await clickAddSteps()
  mounted.pressAt(BESIDE_FAR_EDGE)
  expect(liveRegionText()).toBe('Steps added')
  return mounted
}

describe('"Steps added" under Select once the project changes after it', () => {
  it('gives way to the selection text when an undo takes the flight away', async () => {
    const { session } = await mountWithStepsAdded()

    act(() => void session.undo())

    expect(liveRegionText()).toMatch(SELECTED_PORCH)
  })

  it('gives way to the selection text when a handle of the porch is dragged', async () => {
    const mounted = await mountWithStepsAdded()
    mounted.turnSnappingOff()

    mounted.pressDown(FAR_EDGE_HANDLE)
    mounted.dragTo(FAR_EDGE_600_OUT)
    mounted.release(FAR_EDGE_600_OUT)

    expect(liveRegionText()).toMatch(SELECTED_PORCH)
  })

  it('gives way to the selection text when every flight is removed', async () => {
    const { session, storedPorch, porch } = await mountWithStepsAdded()

    for (const flight of storedPorch()!.steps) {
      act(() => void session.dispatch(removePorchSteps(GROUND_FLOOR_ID, porch.id, flight.id)))
    }

    expect(storedPorch()!.steps).toEqual([])
    expect(liveRegionText()).toMatch(SELECTED_PORCH)
  })
})

describe('"Steps added" by Enter on the button, once the flight is undone', () => {
  it('gives way to the selection text as the pointer way does', async () => {
    const { session } = mountSelectedPorch()
    act(() => addStepsButton().focus())
    await userEvent.keyboard('{Enter}')
    await userEvent.keyboard('{Enter}')
    expect(liveRegionText()).toBe('Steps added')

    act(() => void session.undo())

    expect(liveRegionText()).toMatch(SELECTED_PORCH)
  })
})
