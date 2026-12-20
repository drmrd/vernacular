import { beforeEach, describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import {
  insideCornerPorch,
  threeSidedPorch,
  wrapAroundPorch,
} from '../porch/porch-inside-corner-samples-test-support'
import { between, hasLine, hasLineThrough, ofKind } from '../roof/joined-roof-lines-test-support'
import {
  expectAreaOf,
  expectPlaneEdges,
  fasciaThrough,
  abutmentHeightsThrough,
  planeAreaOf,
  roofOfAlonePorch,
} from './porch-roof-node-test-support'
import type { RoofSceneNode } from './roof-scene-node'

const OPEN_EDGES = ['south', 'east-end', 'north-end', 'west']
const EAVE_HEIGHT_MM = 2325
const WALL_HEIGHT_MM = 2900

/**
 * The wrap-around porch has a plate at 2400, a pitch of 0.25, and an overhang of 300, so its
 * eaves stand at 2400 - 75 = 2325. Its south arm is [-2000, 10000] by [-2000, 0] and its west arm
 * [-2000, 0] by [-2000, 6000], so the eaves stand at y = -2300, x = 10300, y = 6300, and x = -2300.
 * A hip runs at 45 degrees from each outer corner of the eaves, 2300 in to the wall at a height of
 * 2325 + 2300 * 0.25 = 2900.
 */
describe('the roof node of a wrap-around porch with equal arms', () => {
  let roof: RoofSceneNode
  beforeEach(() => {
    roof = roofOfAlonePorch(wrapAroundPorch())
  })

  it('has one plane for each open edge, painted as a porch roof plane of that edge', () => {
    expectPlaneEdges(roof, OPEN_EDGES)
    for (const plane of roof.planes) {
      expect(plane.surface).toStrictEqual({
        kind: 'porch-roof',
        porchId: 'porch-wrap-around',
        edgeId: plane.edgeId,
      })
    }
  })

  it.each([
    [
      'south, a trapezoid 12600 long at the eave and 8000 at the wall, 2300 deep',
      'south',
      23_690_000,
    ],
    ['west, a trapezoid 8600 long at the eave and 4000 at the wall, 2300 deep', 'west', 14_490_000],
    ['east-end, a triangle with two legs of 2300', 'east-end', 2_645_000],
    ['north-end, a triangle with two legs of 2300', 'north-end', 2_645_000],
  ])('covers the plane %s', (_shape, edgeId, areaMm2) => {
    expectAreaOf(planeAreaOf(roof, [edgeId]), areaMm2)
  })

  it('runs one hip from the outer corner of the eaves to the corner of the house walls', () => {
    const hips = ofKind(roof.lines, 'hip')

    expect(hasLine(hips, between([-2300, -2300, EAVE_HEIGHT_MM], [0, 0, WALL_HEIGHT_MM]))).toBe(
      true,
    )
    expect(hasLine(hips, between([10300, -2300, EAVE_HEIGHT_MM], [8000, 0, WALL_HEIGHT_MM]))).toBe(
      true,
    )
    expect(hasLine(hips, between([-2300, 6300, EAVE_HEIGHT_MM], [0, 4000, WALL_HEIGHT_MM]))).toBe(
      true,
    )
  })

  it('abuts the house along both walls', () => {
    expect(hasLineThrough(roof.lines, 'abutment', { x: 5000, y: 0 })).toBe(true)
    expect(hasLineThrough(roof.lines, 'abutment', { x: 0, y: 2000 })).toBe(true)
  })

  it.each([
    ['along the seam between the arms on the south wall line', { x: -1000, y: 0 }],
    ['along the seam between the arms on the west wall line', { x: 0, y: -1000 }],
  ])('has no roof line %s', (_where, point) => {
    for (const kind of ['eave', 'rake', 'abutment', 'ridge', 'hip', 'valley', 'break'] as const) {
      expect(hasLineThrough(roof.lines, kind, point), `a ${kind} line`).toBe(false)
    }
    expect(fasciaThrough(roof, point)).toBe(false)
  })

  it('closes the open edges with a fascia and a soffit and leaves the attached edges open', () => {
    expect(new Set(roof.fascias.map((fascia) => fascia.edgeId))).toStrictEqual(new Set(OPEN_EDGES))
    expect(new Set(roof.soffits.map((soffit) => soffit.edgeId))).toStrictEqual(new Set(OPEN_EDGES))
  })
})

describe('the roof node of a porch around three sides', () => {
  let roof: RoofSceneNode
  beforeEach(() => {
    roof = roofOfAlonePorch(threeSidedPorch())
  })

  it('runs a hip to the corner of the house at each end of the south arm', () => {
    const hips = ofKind(roof.lines, 'hip')

    expect(hasLine(hips, between([-2300, -2300, EAVE_HEIGHT_MM], [0, 0, WALL_HEIGHT_MM]))).toBe(
      true,
    )
    expect(hasLine(hips, between([12300, -2300, EAVE_HEIGHT_MM], [10000, 0, WALL_HEIGHT_MM]))).toBe(
      true,
    )
  })

  it('has one plane for the south eave, 14600 long at the eave and 10000 at the wall, 2300 deep', () => {
    expectAreaOf(planeAreaOf(roof, ['south']), ((14_600 + 10_000) / 2) * 2300)
  })
})

describe('the roof node of a wrap-around porch whose west arm is deeper than its south arm', () => {
  const deeper: Porch = (() => {
    const porch = wrapAroundPorch()
    return {
      ...porch,
      outline: porch.outline.map((edge) =>
        edge.id === 'south' || edge.id === 'west'
          ? { ...edge, start: { ...edge.start, x: -3000 } }
          : edge,
      ),
    }
  })()
  let roof: RoofSceneNode
  beforeEach(() => {
    roof = roofOfAlonePorch(deeper)
  })

  it('turns the hip at the south wall line and runs it on to the west wall', () => {
    const hips = ofKind(roof.lines, 'hip')

    expect(hasLine(hips, between([-3300, -2300, EAVE_HEIGHT_MM], [-1000, 0, WALL_HEIGHT_MM]))).toBe(
      true,
    )
    expect(hasLine(hips, between([-1000, 0, WALL_HEIGHT_MM], [0, 1000, 3150]))).toBe(true)
    expect(hasLine(hips, between([-3300, 6300, EAVE_HEIGHT_MM], [0, 3000, 3150]))).toBe(true)
  })

  it('meets the west wall at 3150 and the south wall at 2900', () => {
    const west = abutmentHeightsThrough(roof, { x: 0, y: 2000 })
    const south = abutmentHeightsThrough(roof, { x: 5000, y: 0 })

    expect(west.length).toBeGreaterThan(0)
    expect(south.length).toBeGreaterThan(0)
    for (const height of west) expect(height).toBeCloseTo(3150, 6)
    for (const height of south) expect(height).toBeCloseTo(WALL_HEIGHT_MM, 6)
  })

  it('covers exactly the eave footprint with its planes, with neither overlap nor gap', () => {
    expectAreaOf(planeAreaOf(roof, ['south']), 26_490_000)
    expectAreaOf(planeAreaOf(roof, ['west']), 17_490_000)
    expectAreaOf(planeAreaOf(roof, ['east-end']), 2_645_000)
    expectAreaOf(planeAreaOf(roof, ['north-end']), 5_445_000)
    expectAreaOf(planeAreaOf(roof, OPEN_EDGES), 52_070_000)
  })
})

describe('the roof node of a porch in the angle of a house', () => {
  let roof: RoofSceneNode
  beforeEach(() => {
    roof = roofOfAlonePorch(insideCornerPorch())
  })

  it('runs a valley from the inside corner of the eaves up to the wing wall', () => {
    expect(
      hasLine(
        ofKind(roof.lines, 'valley'),
        between([2700, -2300, EAVE_HEIGHT_MM], [5000, 0, WALL_HEIGHT_MM]),
      ),
    ).toBe(true)
  })

  it('ends the south eave at the valley and starts the bay-west eave there', () => {
    const southEnds = roof.fascias
      .filter((fascia) => fascia.edgeId === 'south')
      .flatMap((fascia) => [fascia.from.x, fascia.to.x])

    expect(Math.max(...southEnds)).toBeCloseTo(2700, 6)
    expect(fasciaThrough(roof, { x: 2700, y: -2300 })).toBe(true)
  })

  it.each([
    ['south, a parallelogram 3000 long and 2300 deep', 'south', 6_900_000],
    ['west-end, a triangle with two legs of 2300', 'west-end', 2_645_000],
    ['bay-west, a parallelogram 2000 long and 2300 deep', 'bay-west', 4_600_000],
    ['bay-south, a triangle with two legs of 2300', 'bay-south', 2_645_000],
  ])('covers the plane %s', (_shape, edgeId, areaMm2) => {
    expectAreaOf(planeAreaOf(roof, [edgeId]), areaMm2)
  })
})
