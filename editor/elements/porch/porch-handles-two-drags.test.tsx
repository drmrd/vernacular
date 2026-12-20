import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Porch } from '../../../core'
import { pressEscape } from '../roof/roof-tool-plan-test-support'
import {
  CORNERS_3000_DEEP,
  FAR_EDGE_600_OUT,
  FAR_EDGE_HANDLE,
  sortedCorners,
} from './porch-handles-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

/** The far edge dragged 300 mm further out than `FAR_EDGE_600_OUT`, which makes the porch 3300 deep. */
const FAR_EDGE_900_OUT = { x: 4000, y: -3400 }

function copied(porch: Porch | undefined): Porch {
  return structuredClone(porch!)
}

/** The first drag, which makes the front porch 3000 deep. */
function dragFarEdgeOut(mounted: ReturnType<typeof mountSelectedPorch>): void {
  mounted.turnSnappingOff()
  mounted.pressDown(FAR_EDGE_HANDLE)
  mounted.dragTo(FAR_EDGE_600_OUT)
  mounted.release(FAR_EDGE_600_OUT)
}

describe('two drags of the same handle in a row', () => {
  it('are two undo steps, the second taken back first', () => {
    const mounted = mountSelectedPorch()
    const before = copied(mounted.storedPorch())
    dragFarEdgeOut(mounted)

    mounted.pressDown(FAR_EDGE_600_OUT)
    mounted.dragTo(FAR_EDGE_900_OUT)
    mounted.release(FAR_EDGE_900_OUT)
    expect(sortedCorners(mounted.storedPorch()!)[0]!.y).toBe(FAR_EDGE_900_OUT.y)

    act(() => void mounted.session.undo())
    expect(sortedCorners(mounted.storedPorch()!)).toEqual(CORNERS_3000_DEEP)
    act(() => void mounted.session.undo())

    expect(mounted.storedPorch()).toEqual(before)
    expect(mounted.session.canUndo()).toBe(false)
  })

  it('keep the first drag when Escape cuts the second one short', async () => {
    const mounted = mountSelectedPorch()
    const before = copied(mounted.storedPorch())
    dragFarEdgeOut(mounted)
    mounted.pressDown(FAR_EDGE_600_OUT)
    mounted.dragTo(FAR_EDGE_900_OUT)

    await pressEscape()
    mounted.dragTo(FAR_EDGE_900_OUT)
    mounted.release(FAR_EDGE_900_OUT)

    expect(sortedCorners(mounted.storedPorch()!)).toEqual(CORNERS_3000_DEEP)
    act(() => void mounted.session.undo())
    expect(mounted.storedPorch()).toEqual(before)
    expect(mounted.session.canUndo()).toBe(false)
  })
})
