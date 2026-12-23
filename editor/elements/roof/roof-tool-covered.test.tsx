import { act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import { COVERED_RECTANGLE_SENTENCE } from './roof-tool-messages'
import { axisRectangle, liveRegionText, roofCorners } from './roof-tool-plan-test-support'
import { armRoofTool, coverStory, mountRoofTool, planNotice } from './roof-tool-test-support'

const FIRST: Point = { x: 2000, y: 1500 }
const SECOND: Point = { x: 5000, y: 4000 }
const LARGE_FIRST: Point = { x: 1000, y: 500 }
const LARGE_SECOND: Point = { x: 7000, y: 5000 }
// East of the story, past the eave of any roof drawn between FIRST and SECOND.
const PAST_EAVE: Point = { x: 12_000, y: 6000 }

async function mountArmed() {
  const mounted = mountRoofTool()
  await armRoofTool()
  // The clicked chip keeps focus, and a focused chip owns the arrow keys it roves with.
  act(() => (document.activeElement as HTMLElement).blur())
  return mounted
}

async function press(key: string, times = 1): Promise<void> {
  for (let count = 0; count < times; count += 1) {
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    })
  }
}

const ORIGIN: Point = { x: 0, y: 0 }

/** Arrow keys from where the candidate shows to `point`, a whole number of steps away. */
async function moveCandidateTo(shown: () => Point | null, point: Point): Promise<void> {
  const from = shown() ?? ORIGIN
  const across = (point.x - from.x) / CANDIDATE_STEP_MM
  const up = (point.y - from.y) / CANDIDATE_STEP_MM
  await press(across < 0 ? 'ArrowLeft' : 'ArrowRight', Math.abs(across))
  await press(up < 0 ? 'ArrowDown' : 'ArrowUp', Math.abs(up))
}

interface Keyed {
  readonly candidate: () => Point | null
}

/** Two Enter presses, each with the candidate moved to a corner of the rectangle. */
async function pressEnterAt(keyed: Keyed, first: Point, second: Point): Promise<void> {
  await moveCandidateTo(keyed.candidate, first)
  await press('Enter')
  await moveCandidateTo(keyed.candidate, second)
  await press('Enter')
}

describe('two presses with the Roof tool over an existing roof', () => {
  it('at the same points add no roof, say a roof covers the rectangle, and keep the first corner', async () => {
    const { pressAt, roofs } = await mountArmed()
    pressAt(FIRST)
    pressAt(SECOND)
    expect(roofs()).toHaveLength(1)

    pressAt(FIRST)
    pressAt(SECOND)

    expect(roofs()).toHaveLength(1)
    expect(liveRegionText()).toBe(COVERED_RECTANGLE_SENTENCE)
    pressAt(PAST_EAVE)
    expect(roofs().map(roofCorners)).toEqual([
      axisRectangle(FIRST, SECOND),
      axisRectangle(FIRST, PAST_EAVE),
    ])
  })

  it('inside a larger existing roof add a second roof, which has a footprint of its own', async () => {
    const { pressAt, roofs, dispatched } = await mountArmed()
    pressAt(LARGE_FIRST)
    pressAt(LARGE_SECOND)

    pressAt(FIRST)
    pressAt(SECOND)

    expect(dispatched()).toHaveLength(2)
    expect(roofs().map(roofCorners)).toEqual([
      axisRectangle(LARGE_FIRST, LARGE_SECOND),
      axisRectangle(FIRST, SECOND),
    ])
  })

  it('that reach past the eave of an existing roof add a second roof', async () => {
    const { pressAt, roofs } = await mountArmed()
    pressAt(FIRST)
    pressAt(SECOND)

    pressAt({ x: 4000, y: 1000 })
    pressAt({ x: 9000, y: 5000 })

    expect(roofs()).toHaveLength(2)
  })
})

describe('two Enter presses with the Roof tool over an existing roof', () => {
  it('at the same points add no roof, say a roof covers the rectangle, and keep the first corner', async () => {
    const mounted = await mountArmed()
    const { pressAt, roofs } = mounted
    await pressEnterAt(mounted, FIRST, SECOND)
    expect(roofs()).toHaveLength(1)

    await pressEnterAt(mounted, FIRST, SECOND)

    expect(roofs()).toHaveLength(1)
    expect(liveRegionText()).toBe(COVERED_RECTANGLE_SENTENCE)
    pressAt(PAST_EAVE)
    expect(roofs().map(roofCorners)).toEqual([
      axisRectangle(FIRST, SECOND),
      axisRectangle(FIRST, PAST_EAVE),
    ])
  })

  it('inside a larger existing roof add a second roof', async () => {
    const mounted = await mountArmed()
    await pressEnterAt(mounted, LARGE_FIRST, LARGE_SECOND)

    await pressEnterAt(mounted, FIRST, SECOND)

    expect(mounted.roofs().map(roofCorners)).toEqual([
      axisRectangle(LARGE_FIRST, LARGE_SECOND),
      axisRectangle(FIRST, SECOND),
    ])
  })
})

describe('"Cover this story" over a roof drawn by hand', () => {
  it('covers the story, whose own roof has another footprint', async () => {
    const { pressAt, roofs } = await mountArmed()
    pressAt(FIRST)
    pressAt(SECOND)

    await coverStory()

    expect(planNotice()).toBeNull()
    expect(roofs()).toHaveLength(2)
  })
})
