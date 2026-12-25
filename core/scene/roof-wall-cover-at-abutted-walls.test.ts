import { describe, expect, it } from 'vitest'
import type { Roof } from '../model/roof'
import {
  entryBayPorch,
  exampleBuildingWalls,
  teePorch,
  wrapAroundPorch,
} from '../porch/porch-inside-corner-samples-test-support'
import { mainRoof, roofOfCorners, sampleFloor } from '../roof/joined-roof-samples-test-support'
import { straightPorch } from '../roof/porch-run-on-test-support'
import { gutteredHipRoof } from '../roof/roof-gutter-samples-test-support'
import { HIP_KINDS, SAMPLE_OVERHANG_MM, sampleRoof } from '../roof/roof-samples-test-support'
import { gambrelDeckRoof, gambrelRoof } from '../roof/two-plane-roof-samples-test-support'
import {
  DEPTH_MM,
  expectCovered,
  expectUncovered,
  leanTo,
  porchRoofBeside,
  porchRoofOnHouse,
  reachOf,
  roofBeside,
  STORY_MM,
  wall,
  wallAlong,
  WIDTH_MM,
} from './abutted-wall-cover-test-support'
import { nodesOf } from './nodes-of'
import { projectOf } from './porch-reuse-test-support'
import { roofKind } from './roof-kind'
import { coverOf, drawnRoofing, heightsOver, keysOf } from './roof-wall-cover-test-support'
import { deriveSceneGraph } from './scene-graph'

const raisedHip = sampleRoof(HIP_KINDS, { overhang: 300, plateHeight: 2885 })
const flushHip = sampleRoof(HIP_KINDS, { overhang: 0 })
const inset = straightPorch(1000, 9000)

describe('the wall cover of a roof that ends against a wall', () => {
  it.each([
    ['north', 2100],
    ['south', -100],
  ] as const)('is unchanged with its %s edge on the face of the wall', (side, centerY) => {
    const node = roofBeside(leanTo(side), [wallAlong(centerY)])

    expect(keysOf(coverOf(node))).toEqual(keysOf(coverOf(roofBeside(leanTo(side), []))))
  })

  it.each([
    { where: 'centered on the north edge', side: 'north', y: DEPTH_MM, reach: [0, 1900] },
    { where: 'off center on the north edge', side: 'north', y: 2060, reach: [0, 1960] },
    { where: 'centered on the south edge', side: 'south', y: 0, reach: [100, 2000] },
  ] as const)('stops at the near face of a wall $where', ({ side, y, reach }) => {
    const node = roofBeside(leanTo(side), [wallAlong(y)])

    expect(reachOf(coverOf(node))).toEqual(reach)
    expect(reachOf(drawnRoofing(node))).toEqual([0, DEPTH_MM])
  })

  it('stops at the same face of a wall drawn the other way', () => {
    const westward = wall({ x: WIDTH_MM, y: 0 }, { x: 0, y: 0 })

    const node = roofBeside(leanTo('south'), [westward])

    expect(reachOf(coverOf(node))).toEqual([100, DEPTH_MM])
  })

  it('stops at the nearest face of two walls in one line along the edge', () => {
    const thinner = wall({ x: 0, y: DEPTH_MM }, { x: 4000, y: DEPTH_MM })
    const thicker = wall({ x: 4000, y: DEPTH_MM }, { x: WIDTH_MM, y: DEPTH_MM }, 300)

    const cover = coverOf(roofBeside(leanTo('north'), [thinner, thicker]))

    expect(reachOf(cover)).toEqual([0, 1850])
    expectUncovered(cover, [{ x: 1000, y: 1875 }])
    expectCovered(cover, [{ x: 1000, y: 1825 }])
  })

  it('stops at the near face of a wall under a roof whose outline runs clockwise', () => {
    const roof = leanTo('north')
    const outline = roof.outline
      .map((edge, index, edges) => ({ ...edge, start: edges[(index + 1) % 4]!.start }))
      .reverse()

    const cover = coverOf(roofBeside({ ...roof, outline }, [wallAlong(DEPTH_MM)]))

    expect(reachOf(cover)).toEqual([0, 1900])
  })

  it('keeps the heights of the roof up to the face of the wall', () => {
    const cover = coverOf(roofBeside(leanTo('north'), [wallAlong(DEPTH_MM)]))

    expect(heightsOver(cover, { x: 3100, y: 1950 })).toEqual([])
    expect(heightsOver(cover, { x: 3100, y: 1850 })).toEqual([3325])
  })

  it.each([
    { where: 'on the upper slope', roof: gambrelRoof(), height: 5550 },
    { where: 'on a level deck', roof: gambrelDeckRoof(), height: 5000 },
  ])('keeps the heights $where up to the face of the wall', ({ roof, height }) => {
    const outline = roof.outline.map((edge) =>
      edge.id === 'east' ? { ...edge, kind: 'abutting' as const } : edge,
    )
    const eastWall = wall({ x: 10000, y: 0 }, { x: 10000, y: 8000 })

    const cover = coverOf(roofBeside({ ...roof, outline }, [eastWall]))

    expect(heightsOver(cover, { x: 9950, y: 2100 })).toEqual([])
    expect(heightsOver(cover, { x: 9850, y: 2100 })).toEqual([height])
  })

  it('holds nothing of a roof that lies wholly inside the wall', () => {
    const roof = leanTo('north')
    const outline = roof.outline.map((edge) => ({
      ...edge,
      start: { x: edge.start.x, y: edge.start.y === 0 ? 0 : 150 },
    }))

    const node = roofBeside({ ...roof, outline }, [wallAlong(150, 400)])

    expect(drawnRoofing(node)).not.toEqual([])
    expect(coverOf(node)).toEqual([])
  })

  it('cuts a box gutter trough back at the wall along with the roofing', () => {
    const hip = gutteredHipRoof()
    const outline = hip.outline.map(({ gutter, ...edge }) =>
      edge.id === 'north' ? { ...edge, kind: 'abutting' as const } : { ...edge, gutter },
    )
    const northWall = wall({ x: 0, y: 8000 }, { x: 10000, y: 8000 })

    const cover = coverOf(roofBeside({ ...hip, outline } as Roof, [northWall]))

    expect(heightsOver(cover, { x: 10300, y: 7950 })).toEqual([])
    expect(heightsOver(cover, { x: 10300, y: 7850 })).toEqual([2675])
  })
})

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

describe('the walls that do not cut back the wall cover of a roof', () => {
  it.each([
    ['one that crosses the abutting edge', [wall({ x: 3000, y: 1000 }, { x: 3000, y: 3000 })]],
    ['one at a slant to the abutting edge', [wall({ x: 0, y: 1800 }, { x: WIDTH_MM, y: 2200 })]],
    ['a parallel one clear of the edge line', [wallAlong(1500)]],
    [
      'one on the edge line past the end of the roof',
      [wall({ x: 7000, y: DEPTH_MM }, { x: 9000, y: DEPTH_MM })],
    ],
    [
      'those under its eave and gable edges',
      [
        wallAlong(0),
        wall({ x: 0, y: 0 }, { x: 0, y: DEPTH_MM }),
        wall({ x: WIDTH_MM, y: 0 }, { x: WIDTH_MM, y: DEPTH_MM }),
      ],
    ],
  ])('include %s', (_, walls) => {
    const node = roofBeside(leanTo('north'), walls)

    expect(keysOf(coverOf(node))).toEqual(keysOf(coverOf(roofBeside(leanTo('north'), []))))
  })

  it('include the walls of the stories below and above the host floor', () => {
    const thicker = [wallAlong(DEPTH_MM, 300)]
    const floors = [
      { ...sampleFloor('below', 0), walls: thicker },
      {
        ...sampleFloor('host', STORY_MM, { roofs: [leanTo('north')] }),
        walls: [wallAlong(DEPTH_MM)],
      },
      { ...sampleFloor('above', 2 * STORY_MM), walls: thicker },
    ]

    const [node] = nodesOf(deriveSceneGraph({ ...projectOf([], []), floors }), roofKind)

    expect(reachOf(coverOf(node))).toEqual([0, 1900])
  })
})
