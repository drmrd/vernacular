import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import { pressEscape } from '../roof/roof-tool-plan-test-support'
import { planNotice } from '../roof/roof-tool-test-support'
import { pressOnHandle } from './porch-handle-keys-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

const INSIDE_THE_HOUSE = 'A porch cannot stand inside the house'
const NEAR_EDGE_HANDLE: Point = { x: 4000, y: -100 }
const NEAR_EDGE_600_IN: Point = { x: 4000, y: 500 }

/** A porch whose near edge was dragged into the house and released, pressed again on that handle. */
function pressAgainAfterARefusedDrag() {
  const mounted = mountSelectedPorch()
  mounted.turnSnappingOff()
  mounted.pressDown(NEAR_EDGE_HANDLE)
  mounted.dragTo(NEAR_EDGE_600_IN)
  mounted.release(NEAR_EDGE_600_IN)
  expect(planNotice()).toBe(INSIDE_THE_HOUSE)
  mounted.pressDown(NEAR_EDGE_HANDLE)
  return mounted
}

describe('the reason why a handle of a porch was refused', () => {
  it('goes away with the first Escape after a refused arrow key, and the porch stays selected', async () => {
    const mounted = mountSelectedPorch()
    await pressOnHandle('North edge', 'ArrowUp')
    expect(planNotice()).toBe(INSIDE_THE_HOUSE)

    await pressOnHandle('North edge', 'Escape')

    expect(planNotice()).toBeNull()
    expect(mounted.selection.getSelectedElements()).toHaveLength(1)
  })

  it('goes away when Escape ends the next press before the pointer moves', async () => {
    pressAgainAfterARefusedDrag()

    await pressEscape()

    expect(planNotice()).toBeNull()
  })

  it('goes away when the next press is cancelled before the pointer moves', () => {
    pressAgainAfterARefusedDrag()

    fireEvent(
      screen.getByLabelText('Floor plan'),
      new MouseEvent('pointercancel', { bubbles: true }),
    )

    expect(planNotice()).toBeNull()
  })
})
