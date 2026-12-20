import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { FAR_EDGE_600_OUT, FAR_EDGE_HANDLE } from './porch-handles-test-support'
import { pressOnHandle } from './porch-handle-keys-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

const ALONG_THE_FAR_EDGE = { x: FAR_EDGE_HANDLE.x + 600, y: FAR_EDGE_HANDLE.y }

describe('a drag of an edge handle that changes nothing in the porch', () => {
  it('makes no undo step when the pointer moves only along the edge', () => {
    const mounted = mountSelectedPorch()
    const before = structuredClone(mounted.storedPorch()!)
    mounted.turnSnappingOff()

    mounted.pressDown(FAR_EDGE_HANDLE)
    mounted.dragTo(ALONG_THE_FAR_EDGE)
    mounted.release(ALONG_THE_FAR_EDGE)

    expect(mounted.storedPorch()).toEqual(before)
    expect(mounted.session.canUndo()).toBe(false)
  })

  it('makes no undo step when an arrow key moves the handle only along the edge', async () => {
    const mounted = mountSelectedPorch()
    const before = structuredClone(mounted.storedPorch()!)

    await pressOnHandle('South edge', 'ArrowRight')

    expect(mounted.storedPorch()).toEqual(before)
    expect(mounted.session.canUndo()).toBe(false)
  })

  it('makes one undo step that changes nothing when the pointer returns to the press', () => {
    const mounted = mountSelectedPorch()
    const before = structuredClone(mounted.storedPorch()!)
    mounted.turnSnappingOff()

    mounted.pressDown(FAR_EDGE_HANDLE)
    mounted.dragTo(FAR_EDGE_600_OUT)
    mounted.dragTo(FAR_EDGE_HANDLE)
    mounted.release(FAR_EDGE_HANDLE)
    expect(mounted.storedPorch()).toEqual(before)
    expect(mounted.session.canUndo()).toBe(true)
    act(() => void mounted.session.undo())

    expect(mounted.storedPorch()).toEqual(before)
    expect(mounted.session.canUndo()).toBe(false)
  })
})
