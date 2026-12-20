import { describe, expect, it } from 'vitest'
import type { PorchEdge } from '../model/porch'
import type { Point } from '../model/types'
import {
  EDGE_IDS,
  PRECISION,
  TURN_DEGREES,
  expectStarts,
  idsOf,
  turned,
  wrapAround,
} from './porch-handles-inside-corners-test-support'
import { turnedAboutOrigin } from './porch-inside-corner-samples-test-support'
import { porchResized } from './porch-handles'
import { acceptedPorch } from './porch-rules'

describe('porchResized for a step that the rules refuse', () => {
  it('moves the west edge to a place where the arm is wider than two piers', () => {
    const resized = porchResized(
      wrapAround(),
      { kind: 'edge', edgeId: 'west' },
      { x: -1000, y: 2000 },
    )

    expect(resized?.find((edge) => edge.id === 'west')?.start.x).toBeCloseTo(-1000, PRECISION)
    expect(acceptedPorch({ ...wrapAround(), outline: resized as PorchEdge[] })).toBeDefined()
  })

  it.each([
    ['narrower than two piers', { x: -500, y: 2000 }],
    ['over the house', { x: 1000, y: 2000 }],
    ['far past the opposite edge', { x: 5000, y: 2000 }],
  ])('gives nothing for the west edge dragged east to a place %s', (_where, point) => {
    expect(porchResized(wrapAround(), { kind: 'edge', edgeId: 'west' }, point)).toBeUndefined()
  })

  it.each([
    ['narrower than two piers', { x: 4000, y: -500 }],
    ['over the house', { x: 4000, y: 3000 }],
  ])('gives nothing for the south edge dragged north to a place %s', (_where, point) => {
    expect(porchResized(wrapAround(), { kind: 'edge', edgeId: 'south' }, point)).toBeUndefined()
  })

  it('gives nothing for the outer corner dragged until an arm is thinner than two piers', () => {
    expect(
      porchResized(wrapAround(), { kind: 'corner', edgeId: 'south' }, { x: -500, y: -500 }),
    ).toBeUndefined()
  })

  it('gives nothing for a refused step of a porch turned 30 degrees, as for the porch not turned', () => {
    const point = turned({ x: 1000, y: 2000 })

    expect(
      porchResized(
        turnedAboutOrigin(wrapAround(), TURN_DEGREES),
        { kind: 'edge', edgeId: 'west' },
        point,
      ),
    ).toBeUndefined()
  })
})

describe('porchResized that removes an arm', () => {
  it('folds the west arm away when its end is dragged in line with the south wall edge', () => {
    const resized = porchResized(
      wrapAround(),
      { kind: 'edge', edgeId: 'north-end' },
      { x: -1000, y: 0 },
    )

    // The west wall edge and its two corners vanish; the south wall edge and the north end edge,
    // which are now in line, become one edge with the id of the first of them, south-wall.
    expectStarts(resized, [
      { x: -2000, y: -2000 },
      { x: 10000, y: -2000 },
      { x: 10000, y: 0 },
      { x: -2000, y: 0 },
    ])
    expect(idsOf(resized)).toEqual(['south', 'east-end', 'south-wall', 'west'])
  })

  it('gives the L again when the end is dragged back to where it was', () => {
    const resized = porchResized(
      wrapAround(),
      { kind: 'edge', edgeId: 'north-end' },
      { x: -1000, y: 6000 },
    )

    expect(resized).toEqual(wrapAround().outline)
  })
})

describe('porchResized never adds a corner', () => {
  const targets: Point[] = [-3000, -2000, -500, 0, 1000, 11000].flatMap((x) =>
    [-3000, -2000, -500, 0, 3000, 7000].map((y) => ({ x, y })),
  )
  const handles = wrapAround().outline.flatMap((edge) => [
    { kind: 'corner' as const, edgeId: edge.id },
    { kind: 'edge' as const, edgeId: edge.id },
  ])

  it('gives for every drag that holds an outline with no more edges, ids of the porch, square corners, and accepted by the rules', () => {
    let held = 0
    handles.forEach((handle) => {
      targets.forEach((point) => {
        const resized = porchResized(wrapAround(), handle, point)
        const where = `${handle.kind} handle of ${handle.edgeId} dragged to ${point.x}, ${point.y}`

        if (resized === undefined) return
        held += 1
        const outline = resized
        expect(outline.length, where).toBeLessThanOrEqual(EDGE_IDS.length)
        outline.forEach((edge) => expect(EDGE_IDS, where).toContain(edge.id))
        expect(acceptedPorch({ ...wrapAround(), outline }), where).toBeDefined()
        outline.forEach((edge, index) => {
          const next = (outline[(index + 1) % outline.length] as PorchEdge).start
          const after = (outline[(index + 2) % outline.length] as PorchEdge).start
          const dot =
            (next.x - edge.start.x) * (after.x - next.x) +
            (next.y - edge.start.y) * (after.y - next.y)
          expect(dot, where).toBeCloseTo(0, PRECISION)
        })
      })
    })
    expect(held).toBeGreaterThan(0)
  })
})
