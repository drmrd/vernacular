import { act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import { liveRegionText } from './roof-tool-plan-test-support'
import {
  armRoofTool,
  coverStory,
  lShapedWalls,
  mountRoofTool,
  planNotice,
} from './roof-tool-test-support'

const FIRST: Point = { x: 2000, y: 1500 }
const SECOND: Point = { x: 5000, y: 4000 }
// East of the eave of a roof drawn between FIRST and SECOND, so the next roof is not covered.
const THIRD: Point = { x: 10_000, y: 1000 }
// Level with THIRD, so a rectangle between the two has no depth.
const LEVEL_WITH_THIRD: Point = { x: 12_000, y: 1000 }
const FOURTH: Point = { x: 12_000, y: 2500 }
const ORIGIN: Point = { x: 0, y: 0 }

const ROOF_PLACED = 'Roof placed'

async function mountArmed(walls?: ReturnType<typeof lShapedWalls>) {
  const mounted = mountRoofTool(walls === undefined ? {} : { walls })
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

async function moveCandidateTo(shown: () => Point | null, point: Point): Promise<void> {
  const from = shown() ?? ORIGIN
  const across = (point.x - from.x) / CANDIDATE_STEP_MM
  const up = (point.y - from.y) / CANDIDATE_STEP_MM
  await press(across < 0 ? 'ArrowLeft' : 'ArrowRight', Math.abs(across))
  await press(up < 0 ? 'ArrowDown' : 'ArrowUp', Math.abs(up))
}

/** Two Enter presses, each with the candidate moved to a corner of the rectangle. */
async function pressEnterAt(
  keyed: { readonly candidate: () => Point | null },
  first: Point,
  second: Point,
): Promise<void> {
  await moveCandidateTo(keyed.candidate, first)
  await press('Enter')
  await moveCandidateTo(keyed.candidate, second)
  await press('Enter')
}

/** The element that carries the live region's sentence; a repeated sentence replaces it. */
function carrier(): Element | null {
  return document.querySelector('.plan-overlay__live > *')
}

describe('a roof placed with the Roof tool', () => {
  it('is announced after the second press, though the new roof is selected', async () => {
    const { pressAt, roofs, selection } = await mountArmed()

    pressAt(FIRST)
    pressAt(SECOND)

    expect(roofs()).toHaveLength(1)
    expect(selection.getSelectedIds().size).toBe(1)
    expect(liveRegionText()).toBe(ROOF_PLACED)
  })

  it('is announced after the second Enter, though the new roof is selected', async () => {
    const mounted = await mountArmed()

    await pressEnterAt(mounted, FIRST, SECOND)

    expect(mounted.roofs()).toHaveLength(1)
    expect(mounted.selection.getSelectedIds().size).toBe(1)
    expect(liveRegionText()).toBe(ROOF_PLACED)
  })

  it('stops being announced at the next pointer move, which returns to the selection text', async () => {
    const { pressAt, moveTo } = await mountArmed()
    pressAt(FIRST)
    pressAt(SECOND)
    expect(liveRegionText()).toBe(ROOF_PLACED)

    moveTo(THIRD)

    expect(liveRegionText()).toMatch(/^Selected Roof 1/)
  })

  it('is announced again, in a new live region element, when a second roof is placed', async () => {
    const mounted = await mountArmed()
    await pressEnterAt(mounted, FIRST, SECOND)
    expect(liveRegionText()).toBe(ROOF_PLACED)
    const first = carrier()

    await pressEnterAt(mounted, THIRD, FOURTH)

    expect(mounted.roofs()).toHaveLength(2)
    expect(liveRegionText()).toBe(ROOF_PLACED)
    expect(carrier()).not.toBe(first)
  })
})

describe('a standing "Roof placed" with the Roof tool', () => {
  it('is replaced, in the live region and on the plan, by the notice of a refused rectangle', async () => {
    const { pressAt, tapAt, roofs } = await mountArmed()
    pressAt(FIRST)
    pressAt(SECOND)
    expect(liveRegionText()).toBe(ROOF_PLACED)

    tapAt(THIRD)
    tapAt(LEVEL_WITH_THIRD)

    expect(roofs()).toHaveLength(1)
    expect(planNotice()).toBe('No roof fits that rectangle')
    expect(liveRegionText()).toBe('No roof fits that rectangle')
  })
})

describe('"Cover this story" with the Roof tool', () => {
  it('announces one roof for a rectangular story', async () => {
    const { roofs } = await mountArmed()

    await coverStory()

    expect(roofs()).toHaveLength(1)
    expect(liveRegionText()).toBe('Story covered with 1 roof')
  })

  it('announces two roofs for an L-shaped story', async () => {
    const { roofs } = await mountArmed(lShapedWalls())

    await coverStory()

    expect(roofs()).toHaveLength(2)
    expect(liveRegionText()).toBe('Story covered with 2 roofs')
  })

  it('has its announcement replaced by the notice of a refused second covering', async () => {
    await mountArmed()
    await coverStory()
    expect(liveRegionText()).toBe('Story covered with 1 roof')

    await coverStory()

    expect(planNotice()).toBe('This story already has a roof')
    expect(liveRegionText()).toBe('This story already has a roof')
  })
})
