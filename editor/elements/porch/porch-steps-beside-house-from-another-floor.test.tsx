import { describe, expect, it } from 'vitest'
import { stepsInTheWaySentence, type Bay } from '../../../core'
import { GROUND_FLOOR_ID, planNotice } from '../roof/roof-tool-test-support'
import { selectThePorchFromTheUpperFloor } from './porch-other-floor-test-support'
import * as house from './porch-steps-beside-house-test-support'
import { mountPorchWithGround } from './porch-steps-ghost-test-support'
import { activeToolName, clickAddSteps } from './porch-steps-test-support'

/** "Add steps" pressed while the plan shows the upper floor, for a porch west of the bay. */
async function armFromTheUpperFloor(bay: Bay) {
  const porch = house.porchWestOfTheBay()
  const mounted = mountPorchWithGround(porch, { upperFloor: true, bays: [bay] })
  selectThePorchFromTheUpperFloor(mounted)
  await clickAddSteps()
  return mounted
}

describe('"Add steps" for a porch of another floor beside a bay window', () => {
  it('opens the floor of the porch, and the next click moves the flight clear of the bay', async () => {
    const mounted = await armFromTheUpperFloor(house.SHALLOW_BAY)
    expect(mounted.activeFloorId()).toBe(GROUND_FLOOR_ID)

    mounted.pressAt(house.BY_THE_BAY)

    const [added, ...more] = mounted.current().steps
    expect(more).toEqual([])
    expect(added?.edgeId).toBe(house.eastSideOf(mounted.porch))
    expect(added?.position).toBeCloseTo(house.FREE_PLACE_BESIDE_THE_SHALLOW_BAY_MM, 0)
    expect(activeToolName()).toBe('Select')
  })

  it('opens the floor of the porch, and an edge with no room refuses the click', async () => {
    const mounted = await armFromTheUpperFloor(house.DEEP_BAY)
    expect(mounted.activeFloorId()).toBe(GROUND_FLOOR_ID)
    expect(mounted.markedSides()).toEqual(house.SIDES_BUT_THE_EAST)

    mounted.pressAt(house.AT_THE_EAST_SIDE)

    expect(planNotice()).toBe(stepsInTheWaySentence('bay'))
    expect(mounted.dispatched()).toEqual([])
    expect(activeToolName()).toBe('Add steps')
  })
})
