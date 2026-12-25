import { describe, expect, it } from 'vitest'
import type { Bay } from '../model/bay'
import type { Point } from '../model/types'
import { bayFacets, facetLengths, frontLength, frontSkew } from './bay-facets'
import { expectPoint, southBay } from './bay-house-test-support'
import { sampleBowBay, sampleBoxBay } from './bay-test-support'

const HOST_WALL = { start: { x: 0, y: 0 }, end: { x: 8000, y: 0 } }
const DIGITS = 2

type Corners = readonly [Point, Point, Point, Point]

function skewedBox(overrides: Partial<Bay> = {}): Bay {
  return sampleBoxBay({ side: 'negative', depth: 600, endDepth: 625, ...overrides })
}

function expectCorners(bay: Bay, corners: Corners): void {
  const facets = bayFacets(bay, HOST_WALL)
  expect(facets).toHaveLength(3)
  facets.forEach((facet, index) => {
    expectPoint(facet.start, corners[index]!)
    expectPoint(facet.end, corners[index + 1]!)
  })
}

/** How much of the width a side at 45 degrees takes: a little over its depth in floating point. */
function reachAt45(depth: number): number {
  return depth / Math.tan(Math.PI / 4)
}

function expectLengths(bay: Bay, lengths: readonly number[]): void {
  const actual = facetLengths(bay)
  expect(actual).toHaveLength(lengths.length)
  lengths.forEach((length, index) => expect(actual[index]).toBeCloseTo(length, DIGITS))
}

describe('a box bay with two depths', () => {
  it('reaches out by its depth on the start side and by its end depth on the end side', () => {
    expectCorners(skewedBox(), [
      { x: 3100, y: 0 },
      { x: 3100, y: -600 },
      { x: 4900, y: -625 },
      { x: 4900, y: 0 },
    ])
  })

  it('has a side of each depth and a front as long as the line between its corners', () => {
    expectLengths(skewedBox(), [600, 1800.174, 625])
    expect(frontLength(skewedBox())).toBeCloseTo(1800.174, DIGITS)
  })

  it('has a front that stands at a positive angle when the end side is the deeper one', () => {
    expect(frontSkew(skewedBox())).toBeCloseTo(0.796, DIGITS)
  })

  it('keeps the deeper side toward the wall end on the positive side of the wall', () => {
    expectCorners(skewedBox({ side: 'positive' }), [
      { x: 3100, y: 0 },
      { x: 3100, y: 600 },
      { x: 4900, y: 625 },
      { x: 4900, y: 0 },
    ])
  })

  it('has a front that stands at a negative angle when the end side is the shallower one', () => {
    const bay = skewedBox({ endDepth: 575 })

    expectLengths(bay, [600, 1800.174, 575])
    expect(frontSkew(bay)).toBeCloseTo(-0.796, DIGITS)
  })
})

describe('a canted bay with two depths', () => {
  it('ends each side at its own depth along the line of that side', () => {
    const bay = southBay({ endDepth: 700 })

    expectCorners(bay, [
      { x: 2800, y: 0 },
      { x: 3400, y: -600 },
      { x: 4500, y: -700 },
      { x: 5200, y: 0 },
    ])
    expectLengths(bay, [848.528, 1104.536, 989.949])
    expect(frontLength(bay)).toBeCloseTo(1104.536, DIGITS)
    expect(frontSkew(bay)).toBeCloseTo(5.194, DIGITS)
  })

  it('takes the reach of the end side from the end depth and the end side angle', () => {
    const bay = southBay({ endSideAngle: 60, endDepth: 700 })

    expectCorners(bay, [
      { x: 2800, y: 0 },
      { x: 3400, y: -600 },
      { x: 4795.855, y: -700 },
      { x: 5200, y: 0 },
    ])
    expectLengths(bay, [848.528, 1399.432, 808.29])
    expect(frontSkew(bay)).toBeCloseTo(4.098, DIGITS)
  })

  it('has a front as long as the depth difference when its sides take exactly the width', () => {
    const width = reachAt45(600) + reachAt45(700)

    expect(frontLength(southBay({ width, endDepth: 700 }))).toBeCloseTo(100, DIGITS)
  })

  it('has a front length of minus the overlap when the sides cross before the front', () => {
    expect(frontLength(southBay({ width: 1500, endDepth: 1000 }))).toBeCloseTo(-100, DIGITS)
  })
})

describe('a bay whose sides cross before the front', () => {
  it.each([
    ['the end side is the deeper one', southBay({ width: 1500, endDepth: 1000 }), 104.036],
    [
      'the start side is the deeper one',
      southBay({ width: 1500, depth: 1000, endDepth: 600 }),
      -104.036,
    ],
    ['both sides have one depth', southBay({ width: 1000 }), 180],
  ])('has a front turned past a right angle when %s', (_, bay, skew) => {
    expect(frontSkew(bay)).toBeCloseTo(skew, DIGITS)
  })
})

describe('a bay whose front is parallel to the host wall', () => {
  it('has the facets of one depth when the end depth equals the depth', () => {
    expect(bayFacets(skewedBox({ endDepth: 600 }), HOST_WALL)).toEqual(
      bayFacets(sampleBoxBay({ side: 'negative', depth: 600 }), HOST_WALL),
    )
  })

  it.each([
    ['one depth', sampleBoxBay({ side: 'negative' })],
    ['an end depth equal to its depth', skewedBox({ endDepth: 600 })],
  ])('has no skew with %s', (_, bay) => {
    expect(frontSkew(bay)).toBe(0)
  })
})

describe('a bow that carries an end depth', () => {
  const bow = sampleBowBay({ side: 'negative' })
  const bowWithEndDepth = sampleBowBay({ side: 'negative', endDepth: 900 })

  it('keeps the facets of its arc', () => {
    expect(bayFacets(bowWithEndDepth, HOST_WALL)).toEqual(bayFacets(bow, HOST_WALL))
    expect(facetLengths(bowWithEndDepth)).toEqual(facetLengths(bow))
  })

  it('has no skew', () => {
    expect(frontSkew(bowWithEndDepth)).toBe(0)
  })
})
