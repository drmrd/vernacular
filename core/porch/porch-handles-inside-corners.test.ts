import { describe, expect, it } from 'vitest'
import type { Porch, PorchEdge } from '../model/porch'
import {
  TURN_DEGREES,
  EDGE_IDS,
  expectHandleAt,
  expectStarts,
  handleOf,
  idsOf,
  turned,
  wrapAround,
} from './porch-handles-inside-corners-test-support'
import {
  entryBayPorch,
  teePorch,
  threeSidedPorch,
  turnedAboutOrigin,
} from './porch-inside-corner-samples-test-support'
import { porchHandles, porchResized } from './porch-handles'
import { clockwiseForm, samplePorch, storedFrom } from './porch-samples-test-support'

describe('porchHandles of a right-angle outline', () => {
  it('gives a rectangle its eight handles, as before', () => {
    expect(porchHandles(samplePorch())).toHaveLength(8)
  })

  it('gives the wrap-around six corner handles at its edge starts and six edge handles', () => {
    const handles = porchHandles(wrapAround())

    expect(handles).toHaveLength(12)
    wrapAround().outline.forEach((edge, index, edges) => {
      const next = (edges[(index + 1) % edges.length] as PorchEdge).start
      expectHandleAt(handleOf(handles, 'corner', edge.id), edge.start)
      expectHandleAt(handleOf(handles, 'edge', edge.id), {
        x: (edge.start.x + next.x) / 2,
        y: (edge.start.y + next.y) / 2,
      })
    })
  })

  it('puts the handle of the inside corner on the house at the start of the west wall edge', () => {
    expectHandleAt(handleOf(porchHandles(wrapAround()), 'corner', 'west-wall'), { x: 0, y: 0 })
    expectHandleAt(handleOf(porchHandles(wrapAround()), 'edge', 'south'), { x: 4000, y: -2000 })
  })

  it.each([
    ['a porch around three sides', threeSidedPorch(), 16],
    ['a porch with an entry bay', entryBayPorch(), 16],
    ['a porch that turns along a wing', teePorch(8000), 16],
  ])('gives %s a handle at each corner and each edge', (_name, porch, count) => {
    expect(porchHandles(porch)).toHaveLength(count)
  })

  it.each([
    ['clockwise', clockwiseForm(wrapAround())],
    ['stored from its third edge', storedFrom(wrapAround(), 2)],
    ['stored from its last edge', storedFrom(wrapAround(), 5)],
  ])('puts the handles at the stored starts and middles of a porch stored %s', (_form, stored) => {
    const handles = porchHandles(stored)

    expect(handles).toHaveLength(12)
    stored.outline.forEach((edge, index) => {
      const next = (stored.outline[(index + 1) % stored.outline.length] as PorchEdge).start
      expectHandleAt(handleOf(handles, 'corner', edge.id), edge.start)
      expectHandleAt(handleOf(handles, 'edge', edge.id), {
        x: (edge.start.x + next.x) / 2,
        y: (edge.start.y + next.y) / 2,
      })
    })
  })

  it('gives no handle for a convex outline of five corners', () => {
    const pentagon: Porch = {
      ...samplePorch(),
      outline: [
        ...samplePorch().outline.slice(0, 3),
        { id: 'corner-cut', start: { x: 3000, y: 3200 }, kind: 'open' },
        samplePorch().outline[3] as PorchEdge,
      ],
      steps: [],
    }

    expect(porchHandles(pentagon)).toEqual([])
  })

  it('gives no handle for an outline with an inside corner and a side off square', () => {
    const slanted: Porch = {
      ...wrapAround(),
      outline: wrapAround().outline.map((edge) =>
        edge.id === 'north-end' ? { ...edge, start: { x: 300, y: 6000 } } : edge,
      ),
    }

    expect(porchHandles(slanted)).toEqual([])
  })
})

describe('porchResized by an edge handle of an outline with inside corners', () => {
  it('moves the south edge and both of its corners, and keeps the ids', () => {
    const resized = porchResized(
      wrapAround(),
      { kind: 'edge', edgeId: 'south' },
      { x: 4000, y: -2500 },
    )

    expectStarts(resized, [
      { x: -2000, y: -2500 },
      { x: 10000, y: -2500 },
      { x: 10000, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 6000 },
      { x: -2000, y: 6000 },
    ])
    expect(idsOf(resized)).toEqual(EDGE_IDS)
  })

  it('moves the end of the west arm along its length only, wherever along the edge the point is', () => {
    const resized = porchResized(
      wrapAround(),
      { kind: 'edge', edgeId: 'north-end' },
      { x: 900, y: 7000 },
    )

    expectStarts(resized, [
      { x: -2000, y: -2000 },
      { x: 10000, y: -2000 },
      { x: 10000, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 7000 },
      { x: -2000, y: 7000 },
    ])
  })

  it('changes the depth of the west arm when its outer edge moves', () => {
    const resized = porchResized(
      wrapAround(),
      { kind: 'edge', edgeId: 'west' },
      { x: -3000, y: 1000 },
    )

    expectStarts(resized, [
      { x: -3000, y: -2000 },
      { x: 10000, y: -2000 },
      { x: 10000, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 6000 },
      { x: -3000, y: 6000 },
    ])
  })

  it('keeps every kind and roof edge kind', () => {
    const porch = wrapAround()

    const resized = porchResized(porch, { kind: 'edge', edgeId: 'south' }, { x: 4000, y: -2500 })

    expect(resized?.map((edge) => [edge.kind, edge.roofEdge])).toEqual(
      porch.outline.map((edge) => [edge.kind, edge.roofEdge]),
    )
  })

  it('moves the south edge of a porch turned 30 degrees along its own normal', () => {
    const resized = porchResized(
      turnedAboutOrigin(wrapAround(), TURN_DEGREES),
      { kind: 'edge', edgeId: 'south' },
      turned({ x: 4000, y: -2500 }),
    )

    expectStarts(resized, [
      turned({ x: -2000, y: -2500 }),
      turned({ x: 10000, y: -2500 }),
      turned({ x: 10000, y: 0 }),
      turned({ x: 0, y: 0 }),
      turned({ x: 0, y: 6000 }),
      turned({ x: -2000, y: 6000 }),
    ])
  })
})

describe('porchResized by a corner handle of an outline with inside corners', () => {
  it('moves the two edges at the outer corner, changing the depth of both arms', () => {
    const resized = porchResized(
      wrapAround(),
      { kind: 'corner', edgeId: 'south' },
      { x: -2500, y: -3000 },
    )

    // The south arm is now 3000 deep and the west arm 2500; the other corners stay.
    expectStarts(resized, [
      { x: -2500, y: -3000 },
      { x: 10000, y: -3000 },
      { x: 10000, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 6000 },
      { x: -2500, y: 6000 },
    ])
    expect(idsOf(resized)).toEqual(EDGE_IDS)
  })

  it('moves the two edges at the inside corner on the house, each along its own normal', () => {
    const resized = porchResized(
      wrapAround(),
      { kind: 'corner', edgeId: 'west-wall' },
      { x: -500, y: -300 },
    )

    // The south wall edge moves from y = 0 to -300 and the west wall edge from x = 0 to -500.
    expectStarts(resized, [
      { x: -2000, y: -2000 },
      { x: 10000, y: -2000 },
      { x: 10000, y: -300 },
      { x: -500, y: -300 },
      { x: -500, y: 6000 },
      { x: -2000, y: 6000 },
    ])
  })

  it('moves the outer corner of a porch turned 30 degrees', () => {
    const resized = porchResized(
      turnedAboutOrigin(wrapAround(), TURN_DEGREES),
      { kind: 'corner', edgeId: 'south' },
      turned({ x: -2500, y: -3000 }),
    )

    expectStarts(resized, [
      turned({ x: -2500, y: -3000 }),
      turned({ x: 10000, y: -3000 }),
      turned({ x: 10000, y: 0 }),
      turned({ x: 0, y: 0 }),
      turned({ x: 0, y: 6000 }),
      turned({ x: -2500, y: 6000 }),
    ])
  })
})
