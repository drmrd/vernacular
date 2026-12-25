import { describe, expect, it } from 'vitest'
import {
  oneStory,
  roofOfCorners,
  sampleFloor,
  shortGableRoof,
} from '../roof/joined-roof-samples-test-support'
import { GABLE_KINDS, sampleRoof } from '../roof/roof-samples-test-support'
import {
  bottomsByFace,
  expectBottomsOn,
  expectParts,
  expectTiling,
  expectTopsOnLowest,
  nodeOf,
  type Surface,
  wallOf,
} from './roof-gable-wall-parts-test-support'

/** The plate lines of the cross gable's eaves are x = 3000 and x = 7000; its pitch is 0.5. */
function crossPlanes(plate: number): Surface[] {
  return [({ x }) => plate + 0.5 * (x - 3000), ({ x }) => plate + 0.5 * (7000 - x)]
}

const GABLED_MAIN = sampleRoof(GABLE_KINDS)

const ENDS_ON_MAIN = [
  {
    name: 'level plates',
    building: oneStory([GABLED_MAIN, shortGableRoof()]),
    plate: 2700,
    mainAtZero: 2700,
    bottoms: { inside: [3171.5], outside: [3228.5] },
    areaMm2: 228000 - 57 * 57,
  },
  {
    name: 'its own plate higher',
    building: oneStory([GABLED_MAIN, { ...shortGableRoof(), plateHeight: 3000 }]),
    plate: 3000,
    mainAtZero: 2700,
    bottoms: { inside: [3171.5], outside: [3228.5] },
    areaMm2: 3200 * 114 - 57 * 57,
  },
  {
    name: 'its floor 300 mm higher',
    building: {
      floors: [
        sampleFloor('ground', 0, { roofs: [GABLED_MAIN] }),
        sampleFloor('upper', 300, { roofs: [shortGableRoof()] }),
      ],
    },
    plate: 2700,
    mainAtZero: 2400,
    bottoms: { inside: [2871.5], outside: [2928.5] },
    areaMm2: 3200 * 114 - 57 * 57,
  },
  {
    name: 'two roofs with the same planes under it',
    building: oneStory([
      GABLED_MAIN,
      sampleRoof(GABLE_KINDS, { id: 'roof-twin' }),
      shortGableRoof(),
    ]),
    plate: 2700,
    mainAtZero: 2700,
    bottoms: { inside: [3171.5], outside: [3228.5] },
    areaMm2: 228000 - 57 * 57,
  },
]

describe.each(ENDS_ON_MAIN)('a gable wall that ends on another roof, $name', (given) => {
  const north = () => wallOf(nodeOf(given.building, 'roof-gable'), 'north')

  it('stands on the other roof at each face, and reaches its own roof', () => {
    const wall = north()

    expect(bottomsByFace(wall)).toEqual(given.bottoms)
    expectBottomsOn(wall, ({ y }) => given.mainAtZero + 0.5 * y)
    expectTopsOnLowest(wall, crossPlanes(given.plate))
  })

  it('has no ground where its own roof is under the other roof', () => {
    expectTiling(north(), given.areaMm2)
  })
})

/**
 * A hip roof whose south and north planes are those of the gabled roof, and whose east plane passes
 * under it between y = 1000 and y = 5000 on the line of its east wall.
 */
const HIP_UNDER_EAST_END = roofOfCorners('roof-hip', [
  { point: { x: 5000, y: 0 }, kind: 'eave' },
  { point: { x: 11000, y: 0 }, kind: 'eave' },
  { point: { x: 11000, y: 6000 }, kind: 'eave' },
  { point: { x: 5000, y: 6000 }, kind: 'eave' },
])

describe('a gable wall over a roof that shares some of its planes', () => {
  const east = () =>
    wallOf(nodeOf(oneStory([GABLED_MAIN, HIP_UNDER_EAST_END]), 'roof-sample'), 'east')

  it('stands on the other roof along a stretch that starts partway along the wall', () => {
    expect(bottomsByFace(east())).toEqual({ inside: [3228.5], outside: [3171.5] })
  })

  it('has no ground where its own roof is level with the other roof', () => {
    expectParts(east(), [
      [
        [10000, 1000, 3200, 3200],
        [10057, 1000, 3171.5, 3200],
        [10057, 3000, 3171.5, 4200],
        [9943, 3000, 3228.5, 4200],
        [9943, 1057, 3228.5, 3228.5],
      ],
      [
        [10000, 5000, 3200, 3200],
        [10057, 5000, 3171.5, 3200],
        [10057, 3000, 3171.5, 4200],
        [9943, 3000, 3228.5, 4200],
        [9943, 4943, 3228.5, 3228.5],
      ],
    ])
    expectTiling(east(), 4000 * 114 - 57 * 57)
  })
})
