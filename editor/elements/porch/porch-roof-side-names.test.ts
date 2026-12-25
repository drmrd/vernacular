import { describe, expect, it } from 'vitest'
import {
  entryBayPorch,
  teePorch,
  wrapAroundPorch,
} from '../../../core/porch/porch-inside-corner-samples-test-support'
import {
  porchWithGable,
  porchWithoutRoof,
  samplePorch,
} from '../../../core/porch/porch-samples-test-support'
import { porchRoofPlaneNames, porchRoofSideNames } from './porch-roof-side-names'

const HALF_TURN_RADIANS = Math.PI
const QUARTER_TURN_RADIANS = Math.PI / 2
const TEE_EAST_END_MM = 7000

describe('porchRoofSideNames', () => {
  it('names each roof side of a rectangle porch by the side its edge faces, by its first edge id', () => {
    const names = porchRoofSideNames(samplePorch())

    expect(names).toStrictEqual(
      new Map([
        ['south', 'South edge'],
        ['east', 'East edge'],
        ['west', 'West edge'],
      ]),
    )
  })

  it('gives no name to an attached edge', () => {
    expect(porchRoofSideNames(samplePorch()).has('north')).toBe(false)
  })

  it('turns the names with the north bearing', () => {
    const names = porchRoofSideNames(samplePorch(), HALF_TURN_RADIANS)

    expect(names).toStrictEqual(
      new Map([
        ['south', 'North edge'],
        ['east', 'West edge'],
        ['west', 'East edge'],
      ]),
    )
  })

  it('names the sides of the wrap-around porch, one on each side', () => {
    expect(porchRoofSideNames(wrapAroundPorch())).toStrictEqual(
      new Map([
        ['south', 'South edge'],
        ['east-end', 'East edge'],
        ['north-end', 'North edge'],
        ['west', 'West edge'],
      ]),
    )
  })

  it('numbers the sides that face one way in outline order, and a side of two edges is one', () => {
    const names = porchRoofSideNames(entryBayPorch())

    expect(names).toStrictEqual(
      new Map([
        ['front-west', 'South edge 1'],
        ['bay-west', 'West edge 1'],
        ['bay-front', 'South edge 2'],
        ['bay-east', 'East edge 1'],
        ['east-end', 'East edge 2'],
        ['west-end', 'West edge 2'],
      ]),
    )
    expect(names.has('front-east')).toBe(false)
  })

  it('numbers the sides of the T porch that face east and north', () => {
    expect(porchRoofSideNames(teePorch(TEE_EAST_END_MM))).toStrictEqual(
      new Map([
        ['front', 'South edge'],
        ['east-end', 'East edge 1'],
        ['rear-open', 'North edge 1'],
        ['side-open', 'East edge 2'],
        ['side-end', 'North edge 2'],
        ['west-end', 'West edge'],
      ]),
    )
  })

  it('takes the numbers from the compass side after the north bearing turns the names', () => {
    const names = porchRoofSideNames(entryBayPorch(), HALF_TURN_RADIANS)

    expect(names.get('front-west')).toBe('North edge 1')
    expect(names.get('bay-front')).toBe('North edge 2')
    expect(names.get('bay-west')).toBe('East edge 1')
    expect(names.get('west-end')).toBe('East edge 2')
  })

  it('names the open edges of a porch with no roof, as it has a side for each', () => {
    expect(porchRoofSideNames(porchWithoutRoof())).toStrictEqual(
      new Map([
        ['south', 'South edge'],
        ['east', 'East edge'],
        ['west', 'West edge'],
      ]),
    )
  })
})

describe('porchRoofPlaneNames', () => {
  it('names each roof plane by the side it faces, by the edge id of the plane', () => {
    expect(porchRoofPlaneNames(samplePorch())).toStrictEqual(
      new Map([
        ['south', 'South plane'],
        ['east', 'East plane'],
        ['west', 'West plane'],
      ]),
    )
  })

  it('turns the names with the north bearing', () => {
    expect(porchRoofPlaneNames(samplePorch(), QUARTER_TURN_RADIANS)).toStrictEqual(
      new Map([
        ['south', 'West plane'],
        ['east', 'South plane'],
        ['west', 'North plane'],
      ]),
    )
  })

  it('counts a gable side when it numbers, so plane numbers match edge numbers', () => {
    const names = porchRoofPlaneNames(porchWithGable(entryBayPorch(), 'east-end'))

    expect(names.get('front-west')).toBe('South plane 1')
    expect(names.get('bay-front')).toBe('South plane 2')
    expect(names.get('bay-east')).toBe('East plane 1')
  })
})
