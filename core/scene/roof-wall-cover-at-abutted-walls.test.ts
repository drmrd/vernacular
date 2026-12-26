import { describe, expect, it } from 'vitest'
import {
  entryBayPorch,
  exampleBuildingWalls,
  teePorch,
  wrapAroundPorch,
} from '../porch/porch-inside-corner-samples-test-support'
import { mainRoof, roofOfCorners, sampleFloor } from '../roof/joined-roof-samples-test-support'
import { straightPorch } from '../roof/porch-run-on-test-support'
import { HIP_KINDS, SAMPLE_OVERHANG_MM, sampleRoof } from '../roof/roof-samples-test-support'
import {
  expectCovered,
  expectUncovered,
  movedNorth,
  porchRoofBeside,
  porchRoofInFloors,
  porchRoofOnHouse,
  reachOf,
  roofBeside,
  wall,
} from './abutted-wall-cover-test-support'
import { coverOf, drawnRoofing, heightsOver, keysOf } from './roof-wall-cover-test-support'

const raisedHip = sampleRoof(HIP_KINDS, { overhang: 300, plateHeight: 2885 })
const flushHip = sampleRoof(HIP_KINDS, { overhang: 0 })
const inset = straightPorch(1000, 9000)
const southWall = wall({ x: 0, y: 0 }, { x: 10000, y: 0 })
const overhungHip = sampleRoof(HIP_KINDS, { overhang: 300, plateHeight: 2500 })

describe('the wall cover of a porch or bay roof at the house walls', () => {
  it('is unchanged over a porch whose attached edges lie on outer wall faces', () => {
    const porch = wrapAroundPorch()

    const cover = porchRoofBeside(porch, exampleBuildingWalls())

    expect(keysOf(cover)).toEqual(keysOf(porchRoofBeside(porch, [])))
  })

  it('leaves a porch roof off the end of a neighbor wall at a wrap-around corner', () => {
    const walls = [
      wall({ x: 0, y: 0 }, { x: 10000, y: 0 }),
      wall({ x: 0, y: 6000 }, { x: 0, y: 0 }),
    ]

    const cover = porchRoofBeside(wrapAroundPorch(), walls)

    expectUncovered(cover, [
      { x: -60, y: -30 },
      { x: 40, y: -50 },
      { x: -50, y: 40 },
      { x: 4000, y: -50 },
      { x: -50, y: 3000 },
    ])
    expectCovered(cover, [
      { x: 4000, y: -150 },
      { x: -150, y: 3000 },
      { x: -1200, y: -900 },
      { x: -1203, y: -53 },
    ])
  })

  it('covers the strip at one abutting line where another body of the porch roofs it', () => {
    const walls = [
      wall({ x: 0, y: 0 }, { x: 3000, y: 0 }),
      wall({ x: 3000, y: 0 }, { x: 3000, y: 4000 }),
    ]

    const cover = porchRoofBeside(teePorch(8000), walls)

    expectUncovered(cover, [
      { x: 1503, y: -53 },
      { x: 3053, y: 2003 },
    ])
    expectCovered(cover, [
      { x: 4003, y: -53 },
      { x: 3053, y: -1003 },
    ])
  })

  it('keeps a bay roof eave out of the house walls beside the bay', () => {
    const bay = roofOfCorners(
      'roof-bay',
      [
        { point: { x: 0, y: 0 }, kind: 'eave' },
        { point: { x: 900, y: -900 }, kind: 'eave' },
        { point: { x: 2100, y: -900 }, kind: 'eave' },
        { point: { x: 3000, y: 0 }, kind: 'abutting' },
      ],
      SAMPLE_OVERHANG_MM,
    )
    const beside = [
      wall({ x: -3000, y: 0 }, { x: 0, y: 0 }),
      wall({ x: 3000, y: 0 }, { x: 6000, y: 0 }),
    ]

    const cover = coverOf(roofBeside(bay, beside))

    expect(reachOf(cover)[1]).toBe(-100)
    expectUncovered(cover, [
      { x: -300, y: -50 },
      { x: 1500, y: -50 },
      { x: 3300, y: -50 },
    ])
    expectCovered(cover, [
      { x: -300, y: -150 },
      { x: 3300, y: -150 },
    ])
  })
})

describe('the wall cover of a porch roof that reaches past its attached edge', () => {
  it.each([
    {
      porch: 'of several bodies',
      house: mainRoof(),
      stored: wrapAroundPorch(),
      walls: [wall({ x: 0, y: 0 }, { x: 10000, y: 0 }), wall({ x: 0, y: 6000 }, { x: 0, y: 0 })],
      point: { x: 4003, y: -53 },
      height: 2887,
    },
    {
      porch: 'of one body that ends inside the wall',
      house: sampleRoof(HIP_KINDS, { overhang: 300, plateHeight: 2885 }),
      stored: straightPorch(1000, 9000),
      walls: [wall({ x: 0, y: 0 }, { x: 10000, y: 0 })],
      point: { x: 4003, y: -97 },
      height: 2876,
    },
    {
      porch: 'of a house away from the plan origin',
      house: movedNorth(flushHip, 3000),
      stored: movedNorth(inset, 3000),
      walls: [wall({ x: 0, y: 3000 }, { x: 10000, y: 3000 })],
      point: { x: 4003, y: 2903 },
      height: 2876,
    },
  ])(
    'covers the wall that a porch roof $porch passes over on its way up the house roof',
    ({ house, stored, walls, point, height }) => {
      const roof = porchRoofOnHouse(house, stored, walls)

      expect(heightsOver(drawnRoofing(roof), point)).toEqual([height])
      expect(heightsOver(coverOf(roof), point)).toEqual([height])
    },
  )

  it.each([
    { porch: 'with a bay', stored: entryBayPorch(), house: raisedHip, x: 7503, height: 2524 },
    { porch: 'with a bay', stored: entryBayPorch(), house: raisedHip, x: 7953, height: 2412 },
    { porch: 'short of the corners', stored: inset, house: raisedHip, x: 853, height: 2363 },
    { porch: 'short of the corners', stored: inset, house: raisedHip, x: 1053, height: 2413 },
    { porch: 'with a long run-on', stored: inset, house: flushHip, x: 1553, height: 2538 },
  ])(
    'leaves the wall uncovered at x = $x, where a porch roof $porch still ends against it',
    ({ house, stored, x, height }) => {
      const roof = porchRoofOnHouse(house, stored, [wall({ x: 0, y: 0 }, { x: 10000, y: 0 })])
      expect(heightsOver(drawnRoofing(roof), { x, y: -53 })).toEqual([height])
      expect(heightsOver(drawnRoofing(roof), { x, y: 3 })).toEqual([])
      expectUncovered(coverOf(roof), [{ x, y: -53 }])
    },
  )

  it.each([
    { porch: 'short of the corners', stored: inset, x: 1353, height: 2488 },
    { porch: 'short of the corners', stored: inset, x: 8653, height: 2487 },
    { porch: 'with a bay', stored: entryBayPorch(), x: 353, height: 2488 },
  ])(
    'covers the wall at x = $x, where a porch roof $porch lies above the eave overhang of the house',
    ({ stored, x, height }) => {
      const roof = porchRoofOnHouse(overhungHip, stored, [southWall])

      expect(heightsOver(drawnRoofing(roof), { x, y: -53 })).toEqual([height])
      expect(heightsOver(coverOf(roof), { x, y: -53 })).toEqual([height])
    },
  )

  it('covers the wall above the eave overhang of a house on a floor above the ground', () => {
    const floors = [
      sampleFloor('ground', 0),
      {
        ...sampleFloor('upper', 3000, { roofs: [overhungHip], porches: [inset] }),
        walls: [southWall],
      },
    ]

    const roof = porchRoofInFloors(floors, inset.id)

    expect(heightsOver(coverOf(roof), { x: 1353, y: -53 })).toEqual([2488])
  })

  it('ends the cover at the wall where the only roof below the porch roof is of another story', () => {
    const floors = [
      sampleFloor('below', -3000, { roofs: [overhungHip] }),
      { ...sampleFloor('ground', 0, { porches: [inset] }), walls: [southWall] },
    ]

    const roof = porchRoofInFloors(floors, inset.id)

    expect(heightsOver(drawnRoofing(roof), { x: 1353, y: -53 })).toHaveLength(1)
    expectUncovered(coverOf(roof), [{ x: 1353, y: -53 }])
  })

  it('ends the cover at the wall just past where a porch roof stops passing over it', () => {
    const crossGable = roofOfCorners(
      'roof-cross-gable',
      [
        { point: { x: 3000, y: 0 }, kind: 'gable' },
        { point: { x: 7000, y: 0 }, kind: 'eave' },
        { point: { x: 7000, y: 4000 }, kind: 'gable' },
        { point: { x: 3000, y: 4000 }, kind: 'eave' },
      ],
      0,
    )
    const house = [flushHip, { ...crossGable, rakeOverhang: 0, plateHeight: 2700 }]

    const roof = porchRoofOnHouse(house, inset, [southWall])

    expect(heightsOver(drawnRoofing(roof), { x: 3415, y: -23 })).toHaveLength(1)
    expectCovered(coverOf(roof), [{ x: 3385, y: -23 }])
    expectUncovered(coverOf(roof), [{ x: 3415, y: -23 }])
  })
})
