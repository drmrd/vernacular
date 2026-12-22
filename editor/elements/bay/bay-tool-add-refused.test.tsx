import { afterEach, describe, expect, it } from 'vitest'
import { BAY_MESSAGES, type Point } from '../../../core'
import {
  choosePreset,
  chooseType,
  liveRegionText,
  mountArmed,
  planNotice,
  restoreDefaultChoice,
} from './bay-tool-test-support'

const ON_SOUTH_WALL: Point = { x: 4000, y: -100 }

// The choice lasts for the page session, so a test that changes it puts it back for the next.
afterEach(async () => {
  await restoreDefaultChoice()
})

describe('a bay that the plan accepts but the project refuses, with the Bay window tool', () => {
  it('is told by the message of the rule, over the plan and in the live region', async () => {
    const { pressAt } = await mountArmed()
    await chooseType('Box bay')
    await choosePreset('On brackets')

    pressAt(ON_SOUTH_WALL)

    expect(planNotice()).toBe(BAY_MESSAGES.orielOnTheLowestFloor)
    expect(liveRegionText()).toBe(BAY_MESSAGES.orielOnTheLowestFloor)
  })

  it('records nothing and selects nothing', async () => {
    const { pressAt, bays, selection, session } = await mountArmed()
    await chooseType('Box bay')
    await choosePreset('On brackets')
    const before = structuredClone(session.getProject())

    pressAt(ON_SOUTH_WALL)

    expect(bays()).toHaveLength(0)
    expect(session.getProject()).toEqual(before)
    expect(selection.getSelectedIds().size).toBe(0)
  })
})
