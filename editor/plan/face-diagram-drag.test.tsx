import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  FIRST,
  SECOND,
  THIRD,
  THREE_CORNERS,
  bandEdge,
  bandShape,
  cornerHandle,
  drag,
  focus,
  mountDiagram,
  onlyChange,
  outlineShape,
  pointer,
  restoreDrawingBox,
  stubDrawingBox,
} from './face-diagram-test-support'

beforeEach(stubDrawingBox)
afterEach(restoreDrawingBox)

describe('a drag of a handle in a face diagram', () => {
  it('changes the shape once, on release, with the last place', () => {
    const diagram = mountDiagram(THREE_CORNERS)
    const handle = cornerHandle(2)

    pointer.down(handle, SECOND)
    pointer.move(handle, { x: 1500, y: 1200 })
    pointer.move(handle, { x: 2000, y: 1500 })
    expect(diagram.onChange).not.toHaveBeenCalled()
    pointer.up(handle, { x: 2000, y: 1500 })

    expect(onlyChange(diagram)).toEqual(outlineShape(FIRST, { x: 2000, y: 1500 }, THIRD))
  })

  it('changes nothing when Escape ends it', async () => {
    const diagram = mountDiagram(THREE_CORNERS)
    const handle = cornerHandle(2)

    pointer.down(handle, SECOND)
    pointer.move(handle, { x: 2000, y: 1500 })
    focus(handle)
    await diagram.user.keyboard('{Escape}')
    pointer.up(handle, { x: 2000, y: 1500 })

    expect(diagram.onChange).not.toHaveBeenCalled()
  })

  it('moves the whole edge of a band, and no other edge', () => {
    const diagram = mountDiagram(bandShape())

    drag(bandEdge('top'), { x: 1700, y: 2100 }, { x: 2500, y: 1800 })

    expect(onlyChange(diagram)).toEqual(bandShape({ topMm: 1800 }))
  })

  it('moves a side of a band along the wall only', () => {
    const diagram = mountDiagram(bandShape())

    drag(bandEdge('left'), { x: 400, y: 1500 }, { x: 800, y: 1700 })

    expect(onlyChange(diagram)).toEqual(bandShape({ fromMm: 800 }))
  })

  it('does not take a corner off the face', () => {
    const diagram = mountDiagram(THREE_CORNERS)

    drag(cornerHandle(2), SECOND, { x: -500, y: 2900 })

    expect(onlyChange(diagram)).toEqual(outlineShape(FIRST, { x: 0, y: 2400 }, THIRD))
  })

  it('does not take an edge of a band past the opposite edge', () => {
    const diagram = mountDiagram(bandShape())

    drag(bandEdge('top'), { x: 1700, y: 2100 }, { x: 1700, y: 500 })

    expect(onlyChange(diagram)).toEqual(bandShape({ topMm: 900 }))
  })

  it('snaps an edge to the head of an opening', () => {
    const openings = [{ fromMm: 1000, toMm: 2000, bottomMm: 900, topMm: 2100 }]
    const diagram = mountDiagram(bandShape({ bottomMm: 0, topMm: 1500 }), { openings })

    drag(bandEdge('top'), { x: 1700, y: 1500 }, { x: 1700, y: 2090 })

    expect(onlyChange(diagram)).toEqual(bandShape({ bottomMm: 0, topMm: 2100 }))
  })
})
