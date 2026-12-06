import { describe, expect, it } from 'vitest'
import { eavePlanes, roofBody, roofBodyHeightAt, roofFootprint } from './roof-body'
import {
  GABLE_KINDS,
  HIP_KINDS,
  isSamePointSet,
  SHED_KINDS,
  sampleRoof,
  sampleRoofWithoutPlateHeight,
} from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }

describe('roofBody', () => {
  it('uses the plate height the roof stores', () => {
    expect(roofBody(sampleRoof(), FLOOR).plateHeight).toBe(2700)
  })

  it("falls back to the floor's default ceiling height", () => {
    expect(roofBody(sampleRoofWithoutPlateHeight(), FLOOR).plateHeight).toBe(2438)
  })
})

describe('roofFootprint', () => {
  it.each([
    [
      'a hip roof',
      sampleRoof(),
      [
        { x: -400, y: -400 },
        { x: 10400, y: -400 },
        { x: 10400, y: 6400 },
        { x: -400, y: 6400 },
      ],
    ],
    [
      'a gable roof',
      sampleRoof(GABLE_KINDS),
      [
        { x: -300, y: -400 },
        { x: 10300, y: -400 },
        { x: 10300, y: 6400 },
        { x: -300, y: 6400 },
      ],
    ],
    [
      'a shed roof with its north edge abutting',
      sampleRoof({ ...SHED_KINDS, north: 'abutting' }),
      [
        { x: -300, y: -400 },
        { x: 10300, y: -400 },
        { x: 10300, y: 6000 },
        { x: -300, y: 6000 },
      ],
    ],
    [
      'a hip roof with no overhang',
      sampleRoof(HIP_KINDS, { overhang: 0 }),
      [
        { x: 0, y: 0 },
        { x: 10000, y: 0 },
        { x: 10000, y: 6000 },
        { x: 0, y: 6000 },
      ],
    ],
  ])('outsets %s by the overhang of each edge kind', (_name, roof, expected) => {
    expect(isSamePointSet(roofFootprint(roof), expected)).toBe(true)
  })
})

describe('eavePlanes', () => {
  it('gives a gable roof one plane over each eave, facing inward', () => {
    const planes = eavePlanes(sampleRoof(GABLE_KINDS))

    expect(planes.map(({ edgeId }) => edgeId)).toEqual(['south', 'north'])
    const expectedInward = [1, -1]
    planes.forEach(({ inward }, index) => {
      expect(inward.x).toBeCloseTo(0)
      expect(inward.y).toBeCloseTo(expectedInward[index] ?? Number.NaN)
    })
  })
})

describe('roofBodyHeightAt', () => {
  const hip = roofBody(sampleRoof(), FLOOR)

  it.each([
    ['the middle of a hip roof', { x: 5000, y: 3000 }, 4200],
    ['the middle of a hip roof south eave', { x: 5000, y: 0 }, 2700],
    ['the outer edge of a hip roof overhang', { x: 5000, y: -400 }, 2500],
    ['a point nearer the west eave than the south', { x: 1000, y: 3000 }, 3200],
  ])('is the lowest eave plane over %s', (_name, point, height) => {
    expect(roofBodyHeightAt(hip, point)).toBeCloseTo(height)
  })

  it('is undefined outside the footprint', () => {
    expect(roofBodyHeightAt(hip, { x: 5000, y: -401 })).toBeUndefined()
  })

  it('reaches over the rake overhang of a gable roof', () => {
    const gable = roofBody(sampleRoof(GABLE_KINDS), FLOOR)

    expect(roofBodyHeightAt(gable, { x: -300, y: 3000 })).toBeCloseTo(4200)
  })

  it('rises across a shed roof to its high side', () => {
    const shed = roofBody(sampleRoof(SHED_KINDS), FLOOR)

    expect(roofBodyHeightAt(shed, { x: 5000, y: 6000 })).toBeCloseTo(5700)
  })
})
