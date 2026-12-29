import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  FIRST,
  HOVER,
  SECOND,
  SECOND_FINGER,
  THIRD,
  THREE_CORNERS,
  bandEdge,
  bandShape,
  cornerHandle,
  edgeAfterCorner,
  mountDiagram,
  onlyChange,
  outlineShape,
  pointer,
  pressOnHandle,
  restoreDrawingBox,
  stubDrawingBox,
} from './face-diagram-test-support'

beforeEach(stubDrawingBox)
afterEach(restoreDrawingBox)

describe('a press where the hit boxes of two handles cover each other', () => {
  it('takes the edge of a band whose center is nearest, not the one on top', () => {
    const frieze = { bottomMm: 2000, topMm: 2200 }
    const diagram = mountDiagram(bandShape(frieze))
    const bottom = bandEdge('bottom')

    pointer.down(bandEdge('top'), { x: 1700, y: 2000 })
    expect(bottom).toHaveFocus()
    pointer.move(bottom, { x: 1700, y: 1800 })
    pointer.up(bottom, { x: 1700, y: 1800 })

    expect(onlyChange(diagram)).toEqual(bandShape({ ...frieze, bottomMm: 1800 }))
  })

  it('drops the drag when the nearest handle, which has the capture, loses it', () => {
    const diagram = mountDiagram(bandShape({ bottomMm: 2000, topMm: 2200 }))
    const bottom = bandEdge('bottom')

    pointer.down(bandEdge('top'), { x: 1700, y: 2000 })
    pointer.move(bottom, { x: 1700, y: 1800 })
    pointer.loseCapture(bottom)
    pointer.up(bottom, { x: 1700, y: 1800 })

    expect(diagram.onChange).not.toHaveBeenCalled()
  })

  it('takes the corner whose center is nearest, not the handle of the short edge', async () => {
    const [left, right, top] = [
      { x: 1000, y: 1000 },
      { x: 1200, y: 1000 },
      { x: 1100, y: 1800 },
    ]
    const diagram = mountDiagram(outlineShape(left, right, top))
    const edge = await edgeAfterCorner(diagram, 1)
    const corner = cornerHandle(2)

    pointer.down(edge, right)
    expect(corner).toHaveFocus()
    pointer.move(corner, { x: 1500, y: 1200 })
    pointer.up(corner, { x: 1500, y: 1200 })

    expect(onlyChange(diagram)).toEqual(outlineShape(left, { x: 1500, y: 1200 }, top))
  })
})

const HALF_WAY = { x: 1500, y: 1200 }
const END = { x: 2000, y: 1500 }
const MOVED = outlineShape(FIRST, END, THIRD)

/** A drag of corner 2 that the first pointer holds, half way to its end. */
function holdSecondCorner() {
  const diagram = mountDiagram(THREE_CORNERS)
  const handle = cornerHandle(2)
  pointer.down(handle, SECOND)
  pointer.move(handle, HALF_WAY)
  const finish = (): void => {
    pointer.move(handle, END)
    pointer.up(handle, END)
  }
  return { diagram, handle, finish }
}

describe('a second finger while a handle of a face diagram is held', () => {
  it.each([
    { on: 'another handle', number: 3, at: THIRD },
    { on: 'the held handle', number: 2, at: HALF_WAY },
  ])('neither moves nor ends the drag from $on', ({ number, at }) => {
    const { diagram, finish } = holdSecondCorner()
    const touched = cornerHandle(number)

    pointer.down(touched, at, SECOND_FINGER)
    pointer.move(touched, { x: 2500, y: 2000 }, SECOND_FINGER)
    pointer.up(touched, { x: 2500, y: 2000 }, SECOND_FINGER)
    expect(diagram.onChange).not.toHaveBeenCalled()
    finish()

    expect(onlyChange(diagram)).toEqual(MOVED)
  })

  it.each(['cancel', 'loseCapture'] as const)('does not end the drag by its %s', (interrupt) => {
    const { diagram, handle, finish } = holdSecondCorner()

    pointer[interrupt](handle, SECOND_FINGER)
    finish()

    expect(onlyChange(diagram)).toEqual(MOVED)
  })
})

describe('a drag in a face diagram whose pointer goes away', () => {
  it.each(['cancel', 'loseCapture'] as const)(
    'is dropped on %s, so the handle stays and answers the keys again',
    async (interrupt) => {
      const diagram = mountDiagram(bandShape())
      const edge = bandEdge('top')
      pointer.down(edge, { x: 1700, y: 2100 })
      pointer.move(edge, { x: 1700, y: 1800 })

      pointer[interrupt](edge)
      expect(edge).toHaveAttribute('aria-valuenow', '2100')
      pointer.move(edge, { x: 1700, y: 1500 }, HOVER)
      pointer.up(edge, { x: 1700, y: 1500 })
      await pressOnHandle(diagram, edge, '{ArrowUp}')

      expect(onlyChange(diagram)).toEqual(bandShape({ topMm: 2110 }))
    },
  )

  it('is dropped when the same pointer presses again after a release that never came', () => {
    const diagram = mountDiagram(bandShape())
    const top = bandEdge('top')
    const left = bandEdge('left')
    pointer.down(top, { x: 1700, y: 2100 })
    pointer.move(top, { x: 1700, y: 1800 })

    pointer.down(left, { x: 400, y: 1500 })
    // A browser then takes the capture from the first handle, which jsdom does not do by itself.
    pointer.loseCapture(top)
    expect(top).toHaveAttribute('aria-valuenow', '2100')
    pointer.move(left, { x: 800, y: 1500 })
    pointer.up(left, { x: 800, y: 1500 })

    expect(onlyChange(diagram)).toEqual(bandShape({ fromMm: 800 }))
  })
})
