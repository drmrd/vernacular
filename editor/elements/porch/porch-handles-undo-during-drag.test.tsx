import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { undoByKey } from './porch-handle-keys-test-support'
import { FAR_EDGE_600_OUT, FAR_EDGE_HANDLE } from './porch-handles-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

const SIX_HUNDRED_MM_ALONG = 600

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
