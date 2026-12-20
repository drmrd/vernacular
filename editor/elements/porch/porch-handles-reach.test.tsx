import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { FAR_EDGE_HANDLE, sortedCorners } from './porch-handles-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

/** A point 15 screen pixels inside the porch from its far edge handle, at the plan's fixed zoom. */
const FIFTEEN_PIXELS_OFF_THE_HANDLE = { x: 4000, y: -2312 }
const WEST_EDGE_HANDLE = { x: 1000, y: -1300 }
/** The far edge dragged to 500 mm from the wall, which is too thin for a porch. */
const FAR_EDGE_500_DEEP = { x: 4000, y: -600 }
const TRANSLATE = 'elements/translate'

describe('a press near a handle of the selected porch', () => {
  it('moves the whole porch when it lands 15 pixels off the handle', () => {
    const mounted = mountSelectedPorch()
    mounted.turnSnappingOff()
    const before = sortedCorners(mounted.storedPorch()!)

    mounted.pressDown(FIFTEEN_PIXELS_OFF_THE_HANDLE)
    mounted.dragTo({ x: 4500, y: -2312 })
    mounted.release({ x: 4500, y: -2312 })

    expect(mounted.dispatched().map((command) => command.type)).toEqual([TRANSLATE])
    expect(sortedCorners(mounted.storedPorch()!)).toEqual(
      before.map(({ x, y }) => ({ x: x + 500, y })),
    )
  })
})

describe('dragging the far edge handle of the front porch to 500 mm from the wall', () => {
  it('sends nothing and throws nothing, because the rules refuse a porch that thin', () => {
    const mounted = mountSelectedPorch()
    mounted.turnSnappingOff()
    const before = structuredClone(mounted.storedPorch())

    expect(() => {
      mounted.pressDown(FAR_EDGE_HANDLE)
      mounted.dragTo(FAR_EDGE_500_DEEP)
      mounted.release(FAR_EDGE_500_DEEP)
    }).not.toThrow()

    expect(mounted.dispatched()).toEqual([])
    expect(mounted.storedPorch()).toEqual(before)
  })
})

describe('dragging the west edge handle of the front porch in along the wall', () => {
  function dragWestEdgeTo(x: number) {
    const mounted = mountSelectedPorch()
    mounted.turnSnappingOff()
    mounted.pressDown(WEST_EDGE_HANDLE)
    mounted.dragTo({ x, y: WEST_EDGE_HANDLE.y })
    mounted.release({ x, y: WEST_EDGE_HANDLE.y })
    return mounted
  }

  it('slides the flight on the far edge along it, as wide as before, when the edge gets short', () => {
    const mounted = dragWestEdgeTo(4500)

    expect(mounted.storedPorch()!.steps).toEqual([{ ...mounted.porch.steps[0]!, position: 600 }])
  })

  it('narrows the flight to the far edge when the edge is shorter than the flight', () => {
    const mounted = dragWestEdgeTo(6000)

    expect(mounted.storedPorch()!.steps).toEqual([
      { ...mounted.porch.steps[0]!, position: 500, width: 1000 },
    ])
  })
})
