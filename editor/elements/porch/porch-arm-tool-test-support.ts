import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Point } from '../../../core'
import { activeToolName, mountSelectedPorch } from './porch-steps-test-support'

/** What the live region says once "Add arm" is armed. */
export const ARMED_SENTENCE = 'Draw a rectangle that touches the porch'
export const ARM_ADDED = 'Arm added'
export const DOES_NOT_TOUCH = 'An arm must touch the porch'
export const NO_FIT = 'No porch fits that rectangle'

// The front porch of the invented story is 6000 wide, from x = 1000 to x = 7000, and reaches from
// the wall face at y = -100 out to y = -2500. This arm is 2000 wide, flush with the east side, and
// reaches out to y = -5000.
export const ARM_FIRST: Point = { x: 5000, y: -5000 }
export const ARM_SECOND: Point = { x: 7000, y: -1500 }

/** The porch with that arm, in whole millimeters and in no particular order. */
export const JOINED_CORNERS: readonly Point[] = [
  { x: 1000, y: -2500 },
  { x: 5000, y: -2500 },
  { x: 5000, y: -5000 },
  { x: 7000, y: -5000 },
  { x: 7000, y: -100 },
  { x: 1000, y: -100 },
]

/** A rectangle out in the open, 4000 mm from the porch, so it touches nothing. */
export const FAR_FIRST: Point = { x: 2000, y: -9000 }
export const FAR_SECOND: Point = { x: 4000, y: -7000 }

/** 200 mm wide, flush with the east side: narrower than a pier, so no porch fits it. */
export const NARROW_FIRST: Point = { x: 6800, y: -5000 }
export const NARROW_SECOND: Point = { x: 7000, y: -1500 }

export function addArmButton(): HTMLElement {
  return screen.getByRole('button', { name: 'Add arm' })
}

export async function clickAddArm(): Promise<void> {
  await userEvent.click(addArmButton())
}

/** The selected front porch with "Add arm" armed by a click. */
export async function mountArmed(options?: Parameters<typeof mountSelectedPorch>[1]) {
  const mounted = mountSelectedPorch(undefined, options)
  await clickAddArm()
  if (activeToolName() !== 'Add arm') throw new Error('Add arm did not arm its tool')
  return mounted
}
