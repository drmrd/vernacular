import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import { planNotice } from '../roof/roof-tool-test-support'
import { undoByKey } from './porch-handle-keys-test-support'
import { FAR_EDGE_600_OUT, FAR_EDGE_HANDLE } from './porch-handles-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

const SIX_HUNDRED_MM_ALONG = 600
const INSIDE_THE_HOUSE = 'A porch cannot stand inside the house'
const NEAR_EDGE_HANDLE: Point = { x: 4000, y: -100 }
const NEAR_EDGE_300_OUT: Point = { x: 4000, y: -400 }
const NEAR_EDGE_600_IN: Point = { x: 4000, y: 500 }

describe('an undo by key during a drag of the far edge of a porch', () => {
  it('ends the drag with the undo, so the rest of the pointer moves leave the porch as it was', () => {
    const mounted = mountSelectedPorch()
    const before = structuredClone(mounted.storedPorch()!)
    mounted.turnSnappingOff()
    mounted.pressDown(FAR_EDGE_HANDLE)
    mounted.dragTo(FAR_EDGE_600_OUT)
    undoByKey()
    expect(mounted.storedPorch()).toEqual(before)

    const alongTheEdge = { x: FAR_EDGE_600_OUT.x + SIX_HUNDRED_MM_ALONG, y: FAR_EDGE_600_OUT.y }
    mounted.dragTo(alongTheEdge)
    mounted.release(alongTheEdge)

    expect(mounted.storedPorch()).toEqual(before)
    expect(mounted.session.canUndo()).toBe(false)
  })
})

describe('an undo by key during a drag of the attached edge of a porch', () => {
  it('leaves nothing to refuse, so a later move into the house gives no reason', () => {
    const mounted = mountSelectedPorch()
    const before = structuredClone(mounted.storedPorch()!)
    mounted.turnSnappingOff()
    mounted.pressDown(NEAR_EDGE_HANDLE)
    mounted.dragTo(NEAR_EDGE_300_OUT)
    expect(mounted.storedPorch()).not.toEqual(before)
    undoByKey()

    mounted.dragTo(NEAR_EDGE_600_IN)

    expect(mounted.storedPorch()).toEqual(before)
    expect(planNotice()).toBeNull()
    expect(liveRegionText()).not.toContain(INSIDE_THE_HOUSE)

    mounted.release(NEAR_EDGE_600_IN)

    expect(planNotice()).toBeNull()
    expect(liveRegionText()).not.toContain(INSIDE_THE_HOUSE)
  })
})
