import { describe, expect, it } from 'vitest'
import { BAY_MESSAGES, type Point } from '../../../core'
import {
  liveRegionText,
  mountArmed,
  moveCandidateTo,
  planNotice,
  press,
} from './bay-tool-test-support'

const BAY_PLACED = 'Bay window placed'
const BAY_FLIPPED = 'Bay window flipped to the other side of the wall'
const BAY_FLIPPED_BACK = 'Bay window flipped back'

const FIRST: Point = { x: 4000, y: -100 }
const ACROSS_FIRST: Point = { x: 4500, y: -100 }
const SECOND: Point = { x: 1500, y: -100 }
const ELSEWHERE: Point = { x: 6800, y: -100 }

/** The element that carries the live region's sentence; a repeated sentence replaces it. */
function carrier(): Element | null {
  return document.querySelector('.plan-overlay__live > *')
}

describe('a bay placed with the Bay window tool', () => {
  it('is announced after a press, though the new bay is selected', async () => {
    const { pressAt, bays, selection } = await mountArmed()

    pressAt(FIRST)

    expect(bays()).toHaveLength(1)
    expect(selection.getSelectedIds().size).toBe(1)
    expect(liveRegionText()).toBe(BAY_PLACED)
  })

  it('is announced after Enter, though the new bay is selected', async () => {
    const { candidate, bays, selection } = await mountArmed()
    await moveCandidateTo(candidate, FIRST)

    await press('Enter')

    expect(bays()).toHaveLength(1)
    expect(selection.getSelectedIds().size).toBe(1)
    expect(liveRegionText()).toBe(BAY_PLACED)
  })

  it('stops being announced at the next pointer move, which returns to the selection text', async () => {
    const { pressAt, moveTo } = await mountArmed()
    pressAt(FIRST)
    expect(liveRegionText()).toBe(BAY_PLACED)

    moveTo(ELSEWHERE)

    expect(liveRegionText()).toMatch(/^Selected Bay window 1/)
  })

  it('is announced again, in a new live region element, when a second bay is placed', async () => {
    const { pressAt, bays } = await mountArmed()
    pressAt(FIRST)
    expect(liveRegionText()).toBe(BAY_PLACED)
    const first = carrier()

    pressAt(SECOND)

    expect(bays()).toHaveLength(2)
    expect(liveRegionText()).toBe(BAY_PLACED)
    expect(carrier()).not.toBe(first)
  })
})

describe('the flip of the candidate bay with the Bay window tool', () => {
  it('says that the bay flipped, and that it flipped back, in the same words each time', async () => {
    const { candidate } = await mountArmed()
    await moveCandidateTo(candidate, FIRST)

    await press('f')
    expect(liveRegionText()).toBe(BAY_FLIPPED)
    const first = carrier()
    await press('f')
    expect(liveRegionText()).toBe(BAY_FLIPPED_BACK)
    await press('f')

    expect(liveRegionText()).toBe(BAY_FLIPPED)
    expect(carrier()).not.toBe(first)
  })
})

describe('a refused bay with the Bay window tool', () => {
  it('is told in the live region and over the plan by the message of the rule, after a press', async () => {
    const { pressAt, bays } = await mountArmed()
    pressAt(FIRST)
    expect(liveRegionText()).toBe(BAY_PLACED)

    pressAt(ACROSS_FIRST)

    expect(bays()).toHaveLength(1)
    expect(planNotice()).toBe(BAY_MESSAGES.acrossAnotherBay)
    expect(liveRegionText()).toBe(BAY_MESSAGES.acrossAnotherBay)
  })

  it('is told in the same words after Enter', async () => {
    const { pressAt, candidate, bays } = await mountArmed()
    pressAt(FIRST)
    await moveCandidateTo(candidate, ACROSS_FIRST)

    await press('Enter')

    expect(bays()).toHaveLength(1)
    expect(planNotice()).toBe(BAY_MESSAGES.acrossAnotherBay)
    expect(liveRegionText()).toBe(BAY_MESSAGES.acrossAnotherBay)
  })

  it('has its notice replaced by "Bay window placed" at the next bay that is placed', async () => {
    const { pressAt, bays } = await mountArmed()
    pressAt(FIRST)
    pressAt(ACROSS_FIRST)

    pressAt(ELSEWHERE)

    expect(bays()).toHaveLength(2)
    expect(planNotice()).toBeNull()
    expect(liveRegionText()).toBe(BAY_PLACED)
  })
})
