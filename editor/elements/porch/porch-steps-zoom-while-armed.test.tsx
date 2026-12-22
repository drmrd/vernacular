import { describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import { eastOf, mountArmedPorch, mountPorchWithGround } from './porch-steps-ghost-test-support'
import { pressOnAddSteps } from './porch-steps-keyboard-test-support'

const ZOOMED_IN_SCALE = 0.16
const JUST_OUTSIDE_MM = 20

/** The treads to a tenth of a millimeter, as the screen round trip at another zoom leaves them. */
function rounded(treads: readonly (readonly Point[])[]): Point[][] {
  const tenth = (value: number) => Math.round(value * 10) / 10
  return treads.map((tread) => tread.map(({ x, y }) => ({ x: tenth(x), y: tenth(y) })))
}

/** The element that carries the sentence of the live region, which a sentence spoken again replaces. */
function spokenCarrier(): Element | null {
  return document.querySelector('.plan-overlay__live > span')
}

describe('a zoom of the plan while "Add steps" is armed', () => {
  it('keeps the ghost the arrow keys moved, and says nothing new, after a keyboard arm', async () => {
    const mounted = mountPorchWithGround()
    await pressOnAddSteps('{Enter}')
    await pressOnAddSteps('{ArrowUp}')
    const moved = rounded(mounted.ghostTreads())
    const spoken = liveRegionText()
    const carrier = spokenCarrier()

    mounted.zoomTo(ZOOMED_IN_SCALE)

    expect(rounded(mounted.ghostTreads())).toEqual(moved)
    expect(liveRegionText()).toBe(spoken)
    expect(spokenCarrier()).toBe(carrier)
    expect(mounted.dispatched()).toEqual([])
  })

  it('keeps the ghost at the pointer, and says nothing new, after a pointer arm', async () => {
    const mounted = await mountArmedPorch()
    mounted.moveTo(eastOf(JUST_OUTSIDE_MM))
    const shown = rounded(mounted.ghostTreads())
    expect(shown).not.toEqual([])
    const spoken = liveRegionText()
    const carrier = spokenCarrier()

    mounted.zoomTo(ZOOMED_IN_SCALE)

    expect(rounded(mounted.ghostTreads())).toEqual(shown)
    expect(liveRegionText()).toBe(spoken)
    expect(spokenCarrier()).toBe(carrier)
  })
})
