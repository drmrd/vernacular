import { cleanup, fireEvent } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { PORCH_KIND_ID } from '../../../core'
import { pressEscape } from '../roof/roof-tool-plan-test-support'
import {
  CORNERS_3000_DEEP,
  FAR_EDGE_600_OUT,
  FAR_EDGE_HANDLE,
  sortedCorners,
} from './porch-handles-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

const FAR_EDGE_900_OUT = { x: 4000, y: -3400 }

function undoByKey(): void {
  fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true })
}

/** The first drag, which makes the front porch 3000 deep and is its own undo step. */
function mountWithTheFarEdgeDragged() {
  const mounted = mountSelectedPorch()
  mounted.turnSnappingOff()
  mounted.pressDown(FAR_EDGE_HANDLE)
  mounted.dragTo(FAR_EDGE_600_OUT)
  mounted.release(FAR_EDGE_600_OUT)
  return mounted
}

describe('Escape during a drag of a porch handle', () => {
  it('leaves the earlier edit alone when an undo by key already took the drag back', async () => {
    const mounted = mountWithTheFarEdgeDragged()
    mounted.pressDown(FAR_EDGE_600_OUT)
    mounted.dragTo(FAR_EDGE_900_OUT)
    undoByKey()
    expect(sortedCorners(mounted.storedPorch()!)).toEqual(CORNERS_3000_DEEP)

    await pressEscape()

    expect(sortedCorners(mounted.storedPorch()!)).toEqual(CORNERS_3000_DEEP)
    expect(mounted.session.canUndo()).toBe(true)
  })

  it('leaves the earlier edit alone when the press never moved', async () => {
    const mounted = mountWithTheFarEdgeDragged()
    mounted.pressDown(FAR_EDGE_600_OUT)

    await pressEscape()

    expect(sortedCorners(mounted.storedPorch()!)).toEqual(CORNERS_3000_DEEP)
    expect(mounted.session.canUndo()).toBe(true)
  })

  it('keeps the porch selected while it gives the porch back as it was at the press', async () => {
    const mounted = mountSelectedPorch()
    mounted.turnSnappingOff()
    const before = structuredClone(mounted.storedPorch())
    mounted.pressDown(FAR_EDGE_HANDLE)
    mounted.dragTo(FAR_EDGE_600_OUT)

    await pressEscape()

    expect(mounted.storedPorch()).toEqual(before)
    expect(mounted.selection.getSelectedElements()).toEqual([
      { kind: PORCH_KIND_ID, id: mounted.porch.id },
    ])
  })
})
