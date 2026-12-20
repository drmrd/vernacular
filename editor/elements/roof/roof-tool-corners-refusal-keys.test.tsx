import { describe, expect, it } from 'vitest'
import {
  CORNER_REMOVED,
  OPEN_FIRST,
  OPEN_SECOND,
  mountInCorners,
  press,
  setCornerAt,
  type Mounted,
} from './roof-tool-corners-test-support'
import { inMillimeters, liveRegionText } from './roof-tool-plan-test-support'
import { planNotice } from './roof-tool-test-support'

const TOO_FEW_CORNERS = 'A roof needs at least three corners'

/** Two corners by the pointer, then Enter on the first: the outline is refused and both corners stay. */
async function mountRefusedForTooFewCorners(): Promise<Mounted> {
  const mounted = await mountInCorners()
  mounted.pressAt(OPEN_FIRST)
  mounted.pressAt(OPEN_SECOND)
  await setCornerAt(mounted, OPEN_FIRST)
  expect(planNotice()).toBe(TOO_FEW_CORNERS)
  return mounted
}

describe('Backspace with the Roof tool in Corners while a refusal notice stands', () => {
  it('removes the last corner, clears the notice, and says the corner is removed', async () => {
    const mounted = await mountRefusedForTooFewCorners()
    const candidate = mounted.candidate()!

    await press('Backspace')

    expect(planNotice()).toBeNull()
    expect(liveRegionText()).toBe(CORNER_REMOVED)
    expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(
      inMillimeters([OPEN_FIRST, candidate]),
    )
  })
})

describe('an arrow key with the Roof tool in Corners while a refusal notice stands', () => {
  it('clears the notice and moves the candidate one step', async () => {
    const mounted = await mountRefusedForTooFewCorners()
    const candidate = mounted.candidate()!

    await press('ArrowRight')

    expect(planNotice()).toBeNull()
    const moved = { x: candidate.x + 100, y: candidate.y }
    expect(mounted.candidate()).toEqual(moved)
    expect(liveRegionText()).toBe(`Candidate at ${moved.x}, ${moved.y}`)
  })
})
