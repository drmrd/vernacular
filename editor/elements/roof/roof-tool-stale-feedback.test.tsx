import { act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import { liveRegionText } from './roof-tool-plan-test-support'
import { armRoofTool, coverStory, mountRoofTool, planNotice } from './roof-tool-test-support'

const ALREADY_ROOFED = 'This story already has a roof'
const FIRST: Point = { x: 2000, y: 1500 }
// East of the eave of the roof "Cover this story" draws, so no press lands on a roof.
const EAST_FIRST: Point = { x: 10_000, y: 1000 }
const EAST_SECOND: Point = { x: 12_000, y: 2500 }
const ORIGIN: Point = { x: 0, y: 0 }

async function mountArmed() {
  const mounted = mountRoofTool()
  await armRoofTool()
  // The clicked chip keeps focus, and a focused chip owns the arrow keys it roves with.
  blurFocused()
  return mounted
}

function blurFocused(): void {
  act(() => (document.activeElement as HTMLElement).blur())
}

async function press(key: string, times = 1): Promise<void> {
  for (let count = 0; count < times; count += 1) {
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    })
  }
}

/** Arrow keys from where the candidate shows to `point`, a whole number of steps away. */
async function moveCandidateTo(shown: () => Point | null, point: Point): Promise<void> {
  const from = shown() ?? ORIGIN
  const across = (point.x - from.x) / CANDIDATE_STEP_MM
  const up = (point.y - from.y) / CANDIDATE_STEP_MM
  await press(across < 0 ? 'ArrowLeft' : 'ArrowRight', Math.abs(across))
  await press(up < 0 ? 'ArrowDown' : 'ArrowUp', Math.abs(up))
}

/** Covers the story, then covers it again, which says the story already has a roof. */
async function refuseSecondCovering(): Promise<void> {
  await coverStory()
  await coverStory()
  expect(planNotice()).toBe(ALREADY_ROOFED)
}

describe('the notice of a refused "Cover this story"', () => {
  it('is cleared from the plan and the live region by the first press that sets a corner', async () => {
    const { pressAt } = await mountArmed()
    await refuseSecondCovering()

    pressAt(EAST_FIRST)

    expect(planNotice()).toBeNull()
    expect(liveRegionText()).not.toBe(ALREADY_ROOFED)
  })
})

describe('the keyboard candidate after "Cover this story"', () => {
  it('is still shown where it was when the story is covered', async () => {
    const { candidate } = await mountArmed()
    await moveCandidateTo(candidate, FIRST)

    await coverStory()

    expect(candidate()).toEqual(FIRST)
  })

  it('is still shown where it was when the covering is refused', async () => {
    const { candidate } = await mountArmed()
    await coverStory()
    await moveCandidateTo(candidate, FIRST)

    await coverStory()

    expect(planNotice()).toBe(ALREADY_ROOFED)
    expect(candidate()).toEqual(FIRST)
  })
})

describe('a first corner set before a click on "Cover this story"', () => {
  it('by a press is dropped, so the next press sets a new first corner and places no roof', async () => {
    const { pressAt, roofs, outlineCorners, moveTo } = await mountArmed()
    pressAt(EAST_FIRST)

    await coverStory()
    pressAt(EAST_SECOND)

    expect(roofs()).toHaveLength(1)
    moveTo(FIRST)
    expect(outlineCorners()).not.toBeNull()
  })

  it('by Enter is dropped, so the next Enter sets a new first corner and places no roof', async () => {
    const { candidate, roofs } = await mountArmed()
    await moveCandidateTo(candidate, EAST_FIRST)
    await press('Enter')

    await coverStory()
    blurFocused()
    await moveCandidateTo(candidate, EAST_SECOND)
    await press('Enter')

    expect(roofs()).toHaveLength(1)
  })

  it('is dropped when the covering is refused, too', async () => {
    const { pressAt, roofs } = await mountArmed()
    await coverStory()
    pressAt(EAST_FIRST)

    await coverStory()
    pressAt(EAST_SECOND)

    expect(roofs()).toHaveLength(1)
  })
})
