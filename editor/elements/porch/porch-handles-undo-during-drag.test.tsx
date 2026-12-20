import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { undoByKey } from './porch-handle-keys-test-support'
import {
  CORNERS_3000_DEEP,
  FAR_EDGE_600_OUT,
  FAR_EDGE_HANDLE,
  sortedCorners,
} from './porch-handles-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

const SIX_HUNDRED_MM_ALONG = 600

describe('an undo by key during a drag of the far edge of a porch', () => {
  it('lets the porch follow the pointer again at its next move, though that move is only along the edge', () => {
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

    expect(sortedCorners(mounted.storedPorch()!)).toEqual(CORNERS_3000_DEEP)
  })
})
