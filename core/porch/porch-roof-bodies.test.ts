import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { Roof, RoofEdgeKind } from '../model/roof'
import type { Point } from '../model/types'
import {
  entryBayPorch,
  insideCornerPorch,
  threeSidedPorch,
  turnedAboutOrigin,
  wrapAroundPorch,
} from './porch-inside-corner-samples-test-support'
import { porchRoof } from './porch-roof'
import { porchRoofBodies } from './porch-roof-bodies'
import { porchWithoutRoof, samplePorch } from './porch-samples-test-support'

const COORDINATE_DIGITS = 6
const TURN_DEGREES = 30

interface Side {
  id: string
  kind: RoofEdgeKind
}

/** The side of the body that runs from one corner to the next, whichever corner the body starts at. */
function sideBetween(roof: Roof, from: Point, to: Point): Side | undefined {
  const found = roof.outline.find((edge, index) => {
    const next = roof.outline[(index + 1) % roof.outline.length]
    return next !== undefined && sameCorner(edge.start, from) && sameCorner(next.start, to)
  })
  return found === undefined ? undefined : { id: found.id, kind: found.kind }
}

function sameCorner(a: Point, b: Point): boolean {
  return (
    Math.abs(a.x - b.x) < Math.pow(10, -COORDINATE_DIGITS) &&
    Math.abs(a.y - b.y) < Math.pow(10, -COORDINATE_DIGITS)
  )
}

/** West, south, east, north of the body, in millimeters. */
function extentOf(roof: Roof): number[] {
  const xs = roof.outline.map((edge) => edge.start.x)
  const ys = roof.outline.map((edge) => edge.start.y)
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(
    (value) => Math.round(value) + 0,
  )
}

function withoutRoof(porch: Porch): Porch {
  const bare = { ...porch }
  delete bare.roof
  return bare
}

function bodiesOf(porch: Porch): Roof[] {
  return porchRoofBodies(porch)
}

function bodyAt(bodies: readonly Roof[], index: number): Roof {
  const body = bodies[index]
  if (body === undefined) throw new Error(`The porch has no roof body ${index}`)
  return body
}

function kindsAndIds(roof: Roof): string[] {
  return roof.outline.map((edge) => `${edge.id}:${edge.kind}`).sort()
}

function withRoofEdge(porch: Porch, edgeId: string, roofEdge: RoofEdgeKind): Porch {
  return {
    ...porch,
    outline: porch.outline.map((edge) => (edge.id === edgeId ? { ...edge, roofEdge } : edge)),
  }
}

function pentagonPorch(): Porch {
  const rectangle = samplePorch()
  const [south, east, north, west] = rectangle.outline
  if (south === undefined || east === undefined || north === undefined || west === undefined) {
    throw new Error('The sample porch has four edges')
  }
  const cornerCut = {
    id: 'cut',
    start: { x: east.start.x + 1000, y: east.start.y + 1000 },
    kind: 'open' as const,
  }
  return { ...rectangle, outline: [south, east, cornerCut, north, west], steps: [] }
}

function wrapAroundWithObliqueWestEdge(): Porch {
  const porch = wrapAroundPorch()
  return {
    ...porch,
    outline: porch.outline.map((edge) =>
      edge.id === 'west' ? { ...edge, start: { x: -1500, y: 6000 } } : edge,
    ),
  }
}

describe('porchRoofBodies', () => {
  it('lists no body for a porch with no roof', () => {
    expect(bodiesOf(porchWithoutRoof())).toEqual([])
  })

  it('lists no body for a wrap-around porch with no roof', () => {
    expect(bodiesOf(withoutRoof(wrapAroundPorch()))).toEqual([])
  })

  it('lists the one roof that porchRoof gives for a rectangle porch', () => {
    const porch = samplePorch()

    expect(bodiesOf(porch)).toEqual([porchRoof(porch)])
  })

  it('lists one body for a convex porch with five corners', () => {
    const porch = pentagonPorch()

    expect(bodiesOf(porch)).toEqual([porchRoof(porch)])
  })
})

describe('porchRoofBodies of a wrap-around porch', () => {
  it('lists one body for each maximal rectangle, the larger first', () => {
    const bodies = bodiesOf(wrapAroundPorch())

    expect(bodies.map(extentOf)).toEqual([
      [-2000, -2000, 10000, 0],
      [-2000, -2000, 0, 6000],
    ])
  })

  it('gives each body the porch id, pitch, overhang, rake overhang, and plate height', () => {
    const bodies = bodiesOf(wrapAroundPorch())

    for (const body of bodies) {
      expect(body).toMatchObject({
        id: 'porch-wrap-around',
        pitch: 0.25,
        overhang: 300,
        rakeOverhang: 300,
        plateHeight: 2400,
      })
    }
  })

  it('gives the south body eaves on its south, east, and west sides and an abutting north side', () => {
    const body = bodyAt(bodiesOf(wrapAroundPorch()), 0)

    expect(sideBetween(body, { x: -2000, y: -2000 }, { x: 10000, y: -2000 })).toEqual({
      id: 'south',
      kind: 'eave',
    })
    expect(sideBetween(body, { x: 10000, y: -2000 }, { x: 10000, y: 0 })).toEqual({
      id: 'east-end',
      kind: 'eave',
    })
    expect(sideBetween(body, { x: 10000, y: 0 }, { x: -2000, y: 0 })).toEqual({
      id: 'south-wall',
      kind: 'abutting',
    })
    expect(sideBetween(body, { x: -2000, y: 0 }, { x: -2000, y: -2000 })).toEqual({
      id: 'west',
      kind: 'eave',
    })
  })

  it('gives the west body eaves on its south, north, and west sides and an abutting east side', () => {
    const body = bodyAt(bodiesOf(wrapAroundPorch()), 1)

    expect(sideBetween(body, { x: -2000, y: -2000 }, { x: 0, y: -2000 })).toEqual({
      id: 'south',
      kind: 'eave',
    })
    expect(sideBetween(body, { x: 0, y: -2000 }, { x: 0, y: 6000 })).toEqual({
      id: 'west-wall',
      kind: 'abutting',
    })
    expect(sideBetween(body, { x: 0, y: 6000 }, { x: -2000, y: 6000 })).toEqual({
      id: 'north-end',
      kind: 'eave',
    })
    expect(sideBetween(body, { x: -2000, y: 6000 }, { x: -2000, y: -2000 })).toEqual({
      id: 'west',
      kind: 'eave',
    })
  })

  it('shows a roof edge kind of an outline edge on every body side with that edge id', () => {
    const bodies = bodiesOf(withRoofEdge(wrapAroundPorch(), 'west', 'gable'))

    expect(bodies.map((body) => body.outline.find((edge) => edge.id === 'west')?.kind)).toEqual([
      'gable',
      'gable',
    ])
  })

  it('keeps the ids and kinds of every body when the porch is turned 30 degrees', () => {
    const turned = turnedAboutOrigin(wrapAroundPorch(), TURN_DEGREES)

    expect(bodiesOf(turned).map(kindsAndIds)).toEqual(bodiesOf(wrapAroundPorch()).map(kindsAndIds))
  })

  it('lists no body when an edge beside an inside corner is oblique', () => {
    expect(bodiesOf(wrapAroundWithObliqueWestEdge())).toEqual([])
  })
})

describe('porchRoofBodies of the other inside-corner porches', () => {
  it('lists three bodies for a porch around three sides', () => {
    expect(bodiesOf(threeSidedPorch()).map(extentOf)).toEqual([
      [-2000, -2000, 12000, 0],
      [-2000, -2000, 0, 6000],
      [10000, -2000, 12000, 6000],
    ])
  })

  describe('a porch in the angle of an L-shaped house', () => {
    it('lists two bodies, each with two abutting sides', () => {
      const bodies = bodiesOf(insideCornerPorch())

      expect(bodies.map(extentOf)).toEqual([
        [0, -2000, 5000, 0],
        [3000, -4000, 5000, 0],
      ])
      expect(
        bodies.map((body) => body.outline.filter((edge) => edge.kind === 'abutting').length),
      ).toEqual([2, 2])
    })
  })

  describe('a porch with an entry bay', () => {
    it('lists the strip and the bay', () => {
      expect(bodiesOf(entryBayPorch()).map(extentOf)).toEqual([
        [0, -2000, 8000, 0],
        [3000, -3500, 5000, 0],
      ])
    })

    it('gives the front side of the strip the first of the two front edges', () => {
      const strip = bodyAt(bodiesOf(entryBayPorch()), 0)

      expect(sideBetween(strip, { x: 0, y: -2000 }, { x: 8000, y: -2000 })).toEqual({
        id: 'front-west',
        kind: 'eave',
      })
    })

    it('gives the bay its three open sides by their edge ids and an abutting side on the wall', () => {
      const bay = bodyAt(bodiesOf(entryBayPorch()), 1)

      expect(sideBetween(bay, { x: 3000, y: -3500 }, { x: 5000, y: -3500 })).toEqual({
        id: 'bay-front',
        kind: 'eave',
      })
      expect(sideBetween(bay, { x: 5000, y: -3500 }, { x: 5000, y: 0 })).toEqual({
        id: 'bay-east',
        kind: 'eave',
      })
      expect(sideBetween(bay, { x: 5000, y: 0 }, { x: 3000, y: 0 })).toEqual({
        id: 'wall',
        kind: 'abutting',
      })
      expect(sideBetween(bay, { x: 3000, y: 0 }, { x: 3000, y: -3500 })).toEqual({
        id: 'bay-west',
        kind: 'eave',
      })
    })
  })
})
