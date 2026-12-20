import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import { liveRegionText, pressEscape } from '../roof/roof-tool-plan-test-support'
import { planNotice } from '../roof/roof-tool-test-support'
import { pressOnHandle } from './porch-handle-keys-test-support'
import { sortedCorners } from './porch-handles-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

const INSIDE_THE_HOUSE = 'A porch cannot stand inside the house'
const NEAR_EDGE_HANDLE: Point = { x: 4000, y: -100 }
const NEAR_EDGE_600_IN: Point = { x: 4000, y: 500 }
const NEAR_EDGE_200_OUT: Point = { x: 4000, y: -300 }
const NORTHEAST_CORNER: Point = { x: 7000, y: -100 }
const NORTHEAST_CORNER_600_IN: Point = { x: 7000, y: 500 }

describe('a handle of a porch that stands against the front wall of the house', () => {
  it('refuses a drag of the attached edge into the house, saying why, and keeps the porch', () => {
    const mounted = mountSelectedPorch()
    const before = structuredClone(mounted.storedPorch()!)
    mounted.turnSnappingOff()

    mounted.pressDown(NEAR_EDGE_HANDLE)
    mounted.dragTo(NEAR_EDGE_600_IN)
    mounted.release(NEAR_EDGE_600_IN)

    expect(mounted.storedPorch()).toEqual(before)
    expect(planNotice()).toBe(INSIDE_THE_HOUSE)
    expect(mounted.session.canUndo()).toBe(false)
  })

  it('refuses a drag of the corner on the wall into the house, saying why, and keeps the porch', () => {
    const mounted = mountSelectedPorch()
    const before = structuredClone(mounted.storedPorch()!)
    mounted.turnSnappingOff()

    mounted.pressDown(NORTHEAST_CORNER)
    mounted.dragTo(NORTHEAST_CORNER_600_IN)
    mounted.release(NORTHEAST_CORNER_600_IN)

    expect(mounted.storedPorch()).toEqual(before)
    expect(planNotice()).toBe(INSIDE_THE_HOUSE)
    expect(mounted.session.canUndo()).toBe(false)
  })

  it('takes the reason down when Escape ends a drag that was refused from its first move', async () => {
    const mounted = mountSelectedPorch()
    const before = structuredClone(mounted.storedPorch()!)
    mounted.turnSnappingOff()

    mounted.pressDown(NEAR_EDGE_HANDLE)
    mounted.dragTo(NEAR_EDGE_600_IN)
    expect(planNotice()).toBe(INSIDE_THE_HOUSE)
    await pressEscape()

    expect(mounted.storedPorch()).toEqual(before)
    expect(planNotice()).toBeNull()
  })

  it('keeps the last outline that held when a drag goes on into the house', () => {
    const mounted = mountSelectedPorch()
    mounted.turnSnappingOff()

    mounted.pressDown(NEAR_EDGE_HANDLE)
    mounted.dragTo(NEAR_EDGE_200_OUT)
    const accepted = structuredClone(mounted.storedPorch()!)
    mounted.dragTo(NEAR_EDGE_600_IN)
    mounted.release(NEAR_EDGE_600_IN)

    expect(mounted.storedPorch()).toEqual(accepted)
    expect(sortedCorners(accepted).map((corner) => corner.y)).toContain(-300)
    expect(planNotice()).toBe(INSIDE_THE_HOUSE)
  })

  it('refuses an arrow key that moves the attached edge into the house, saying why', async () => {
    const mounted = mountSelectedPorch()
    const before = structuredClone(mounted.storedPorch()!)

    await pressOnHandle('North edge', 'ArrowUp')

    expect(mounted.storedPorch()).toEqual(before)
    expect(planNotice()).toBe(INSIDE_THE_HOUSE)
    expect(liveRegionText()).toBe(INSIDE_THE_HOUSE)
    expect(mounted.session.canUndo()).toBe(false)
  })

  it('refuses an arrow key that moves the corner on the wall into the house, saying why', async () => {
    const mounted = mountSelectedPorch()
    const before = structuredClone(mounted.storedPorch()!)

    await pressOnHandle('Northeast corner', 'ArrowUp')

    expect(mounted.storedPorch()).toEqual(before)
    expect(planNotice()).toBe(INSIDE_THE_HOUSE)
    expect(liveRegionText()).toBe(INSIDE_THE_HOUSE)
    expect(mounted.session.canUndo()).toBe(false)
  })
})
