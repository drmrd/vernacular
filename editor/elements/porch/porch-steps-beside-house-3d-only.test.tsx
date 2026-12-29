import { describe, expect, it, vi } from 'vitest'
import { flightGhostPrisms } from '../../../core'
import * as house from './porch-steps-beside-house-test-support'
import { mountArmedPorch, mountPorchWithGround } from './porch-steps-ghost-test-support'
import { pressOnAddSteps } from './porch-steps-keyboard-test-support'
import { sceneGhost } from './porch-steps-scene-aim-test-support'
import { clickAddSteps, switchToView } from './porch-steps-test-support'

vi.mock('../../../bridge', async (importOriginal) => {
  const { withStubbedSceneCanvas } = await import('./porch-steps-scene-pane-test-support')
  return withStubbedSceneCanvas(await importOriginal<typeof import('../../../bridge')>())
})

const beside = { bays: [house.DEEP_BAY], scenePane: true }

describe('"Add steps" beside a bay window in the 3D-only view', () => {
  it('starts at a free place when the pointer arms it, and Enter adds the flight there', async () => {
    const porch = house.narrowPorchEastOfTheBay()
    const mounted = mountPorchWithGround(porch, beside)
    await switchToView('preview')

    await clickAddSteps()

    const start = mounted.candidateAt(house.EAST_MIDDLE_OF_THE_NARROW_PORCH)
    if (start?.kind !== 'snapped') throw new Error('The ghost does not snap there')
    const prisms = flightGhostPrisms(start, mounted.context())
    expect(sceneGhost(mounted)).toMatchObject({ prisms, snapped: true })

    await pressOnAddSteps('{Enter}')

    expect(mounted.current().steps.map(({ edgeId }) => edgeId)).toEqual([
      house.eastSideOfTheNarrowPorch(porch),
    ])
  })

  it('leaves the blocked side without a mark on the way back to the plan', async () => {
    const mounted = await mountArmedPorch(house.porchWestOfTheBay(), beside)
    await switchToView('preview')

    await switchToView('split')

    expect(mounted.markedSides()).toEqual(house.SIDES_BUT_THE_EAST)
  })
})
