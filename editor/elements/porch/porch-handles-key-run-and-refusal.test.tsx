import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import { planNotice } from '../roof/roof-tool-test-support'
import { frontPorchCorners, holdOnHandle, releaseOnHandle } from './porch-handle-keys-test-support'
import { sortedCorners } from './porch-handles-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

const SOUTH_EDGE = 'South edge'
const STEP_MM = 100
const FAR_EDGE_MM = -2500
const PRESSES = 3
const INSIDE_THE_HOUSE = 'A porch cannot stand inside the house'
const NEAR_EDGE_HANDLE: Point = { x: 4000, y: -100 }
const NEAR_EDGE_600_IN: Point = { x: 4000, y: 500 }

describe('a held arrow key on a handle of the porch', () => {
  it('moves the handle at each press, and the whole run is one undo step', () => {
    const { session, storedPorch } = mountSelectedPorch()
    const before = structuredClone(storedPorch()!)

    holdOnHandle(SOUTH_EDGE, 'ArrowDown', PRESSES)
    releaseOnHandle(SOUTH_EDGE, 'ArrowDown')

    expect(sortedCorners(storedPorch()!)).toEqual(
      frontPorchCorners({ farEdge: FAR_EDGE_MM - PRESSES * STEP_MM }),
    )
    act(() => void session.undo())
    expect(storedPorch()).toEqual(before)
    expect(session.canUndo()).toBe(false)
  })
})

describe('a drag of a handle of the porch to a point the rules refuse', () => {
  it('says why while the pointer is still held, and keeps the porch', () => {
    const mounted = mountSelectedPorch()
    const before = structuredClone(mounted.storedPorch()!)
    mounted.turnSnappingOff()

    mounted.pressDown(NEAR_EDGE_HANDLE)
    mounted.dragTo(NEAR_EDGE_600_IN)

    expect(planNotice()).toBe(INSIDE_THE_HOUSE)
    expect(mounted.storedPorch()).toEqual(before)
  })
})
