import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  FIRST,
  SECOND,
  THIRD,
  SECONDARY,
  THREE_CORNERS,
  bandEdge,
  bandShape,
  cornerHandle,
  drag,
  edgeAfterCorner,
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

  it.each([
    {
      name: 'top',
      to: 'the head',
      from: { x: 1700, y: 1500 },
      over: { x: 1700, y: 2090 },
      moved: { topMm: 2100 },
    },
    {
      name: 'left',
      to: 'a jamb',
      from: { x: 400, y: 750 },
      over: { x: 2180, y: 750 },
      moved: { fromMm: 2200 },
    },
  ] as const)(
    'snaps the $name edge to $to of an opening that is not beside its middle',
    ({ name, from, over, moved }) => {
      const openings = [{ fromMm: 2200, toMm: 2800, bottomMm: 900, topMm: 2100 }]
      const low = { bottomMm: 0, topMm: 1500 }
      const diagram = mountDiagram(bandShape(low), { openings })

      drag(bandEdge(name), from, over)

      expect(onlyChange(diagram)).toEqual(bandShape({ ...low, ...moved }))
    },
  )
})

const MIDDLE_OF_FIRST_EDGE = { x: 800, y: 600 }

describe('a move of an edge of an outline', () => {
  it.each([
    {
      move: 'moves both its corners by the same amount',
      to: { x: 1000, y: 700 },
      corners: [
        { x: 600, y: 400 },
        { x: 1400, y: 1000 },
      ],
    },
    {
      move: 'stops where its outer corner meets the face',
      to: { x: -500, y: 600 },
      corners: [
        { x: 0, y: 300 },
        { x: 800, y: 900 },
      ],
    },
  ])('by a drag $move', async ({ to, corners }) => {
    const diagram = mountDiagram(THREE_CORNERS)

    drag(await edgeAfterCorner(diagram, 1), MIDDLE_OF_FIRST_EDGE, to)

    expect(onlyChange(diagram)).toEqual(outlineShape(...corners, THIRD))
  })

  it('by an arrow key moves both its corners by one step', async () => {
    const diagram = mountDiagram(THREE_CORNERS)
    await edgeAfterCorner(diagram, 1)

    await diagram.user.keyboard('{ArrowLeft}')

    const moved = [
      { x: 390, y: 300 },
      { x: 1190, y: 900 },
    ]
    expect(onlyChange(diagram)).toEqual(outlineShape(...moved, THIRD))
  })

  it('by an arrow key stops where its outer corner meets the face', async () => {
    const diagram = mountDiagram(outlineShape({ x: 5, y: 300 }, SECOND, THIRD))
    await edgeAfterCorner(diagram, 1)

    await diagram.user.keyboard('{ArrowLeft}')

    const moved = [
      { x: 0, y: 300 },
      { x: 1195, y: 900 },
    ]
    expect(onlyChange(diagram)).toEqual(outlineShape(...moved, THIRD))
  })
})

describe('what a face diagram shows during a drag', () => {
  it('is the value of the edge as it moves, and the old value after Escape', async () => {
    const diagram = mountDiagram(bandShape())
    const edge = bandEdge('top')

    pointer.down(edge, { x: 1700, y: 2100 })
    pointer.move(edge, { x: 1700, y: 1800 })
    expect(edge).toHaveAttribute('aria-valuenow', '1800')
    await diagram.user.keyboard('{Escape}')

    expect(edge).toHaveAttribute('aria-valuenow', '2100')
  })
})

describe('a press on a handle that changes nothing', () => {
  it.each([
    ['with no move', []],
    ['that wobbles by 3 px', [{ x: 1230, y: 900 }]],
    ['that is dragged back to its start', [{ x: 2000, y: 1500 }, SECOND]],
  ] as const)('is one %s', (_, places) => {
    const diagram = mountDiagram(THREE_CORNERS)

    drag(cornerHandle(2), SECOND, ...places)

    expect(diagram.onChange).not.toHaveBeenCalled()
  })

  it('is one of the secondary button', () => {
    const diagram = mountDiagram(THREE_CORNERS)
    const handle = cornerHandle(2)
    const to = { x: 2000, y: 1500 }

    pointer.down(handle, SECOND, SECONDARY)
    pointer.move(handle, to, SECONDARY)
    pointer.up(handle, to, SECONDARY)

    expect(diagram.onChange).not.toHaveBeenCalled()
  })
})
