import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { sampleBay } from './bay-test-support'
import { bayFacets } from './bay-facets'

const EAST_WALL = { start: { x: 0, y: 0 }, end: { x: 8000, y: 0 } }
const SLANTED_WALL = { start: { x: 0, y: 0 }, end: { x: 3000, y: 4000 } }
const DIGITS = 3

function expectPoint(actual: Point | undefined, expected: Point): void {
  expect(actual?.x).toBeCloseTo(expected.x, DIGITS)
  expect(actual?.y).toBeCloseTo(expected.y, DIGITS)
}

function expectCorners(
  facets: ReturnType<typeof bayFacets>,
  corners: [Point, Point, Point, Point],
): void {
  expect(facets).toHaveLength(3)
  facets.forEach((facet, index) => {
    expectPoint(facet.start, corners[index] as Point)
    expectPoint(facet.end, corners[index + 1] as Point)
  })
}

describe('the facets of a canted bay', () => {
  it('run from the host wall out, across the front, and back, nearest the wall start first', () => {
    const facets = bayFacets(sampleBay(), EAST_WALL)

    expectCorners(facets, [
      { x: 2800, y: 0 },
      { x: 3400, y: 600 },
      { x: 4600, y: 600 },
      { x: 5200, y: 0 },
    ])
  })

  it('have a front of 1200 and sides of about 849 for the sample bay', () => {
    const [first, front] = bayFacets(sampleBay(), EAST_WALL)

    expect(
      front && Math.hypot(front.end.x - front.start.x, front.end.y - front.start.y),
    ).toBeCloseTo(1200, DIGITS)
    expect(
      first && Math.hypot(first.end.x - first.start.x, first.end.y - first.start.y),
    ).toBeCloseTo(848.53, 1)
  })

  it('have ids that name the bay and the number of the facet', () => {
    const facets = bayFacets(sampleBay({ id: 'oriel' }), EAST_WALL)

    expect(facets.map((facet) => facet.id)).toEqual([
      'bay:oriel:facet:0',
      'bay:oriel:facet:1',
      'bay:oriel:facet:2',
    ])
    expect(facets.map((facet) => facet.index)).toEqual([0, 1, 2])
  })

  it('stand on the other side of the wall for the negative side, in the same order along it', () => {
    const facets = bayFacets(sampleBay({ side: 'negative' }), EAST_WALL)

    expectCorners(facets, [
      { x: 2800, y: 0 },
      { x: 3400, y: -600 },
      { x: 4600, y: -600 },
      { x: 5200, y: 0 },
    ])
  })

  it('follow a host wall that is not a multiple of 90 degrees', () => {
    const facets = bayFacets(sampleBay({ position: 2500 }), SLANTED_WALL)

    expectCorners(facets, [
      { x: 780, y: 1040 },
      { x: 660, y: 1880 },
      { x: 1380, y: 2840 },
      { x: 2220, y: 2960 },
    ])
  })

  it('give the end side its own angle and take the front from what is left', () => {
    const facets = bayFacets(sampleBay({ endSideAngle: 60 }), EAST_WALL)
    const front = facets[1]

    expect(front && front.end.x - front.start.x).toBeCloseTo(1453.59, 1)
    expectCorners(facets, [
      { x: 2800, y: 0 },
      { x: 3400, y: 600 },
      { x: 4853.59, y: 600 },
      { x: 5200, y: 0 },
    ])
  })
})

describe('the facets of a box bay', () => {
  it('stand square to the host wall, whatever side angle the record holds', () => {
    const facets = bayFacets(
      sampleBay({ type: 'box-bay', width: 1800, depth: 450, sideAngle: 45 }),
      EAST_WALL,
    )

    expectCorners(facets, [
      { x: 3100, y: 0 },
      { x: 3100, y: 450 },
      { x: 4900, y: 450 },
      { x: 4900, y: 0 },
    ])
  })
})

describe('the facets of a bay whose type the registry does not hold', () => {
  it('are laid out in the canted form from the stored numbers', () => {
    const facets = bayFacets(sampleBay({ type: 'pack-bay' }), EAST_WALL)

    expectCorners(facets, [
      { x: 2800, y: 0 },
      { x: 3400, y: 600 },
      { x: 4600, y: 600 },
      { x: 5200, y: 0 },
    ])
  })
})
