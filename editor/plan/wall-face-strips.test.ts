import { describe, expect, it } from 'vitest'
import { linePath, type WallSceneNode } from '../../core'
import { sampleWall } from './draw-plan-test-fixtures'
import { ring, sorted, stripWallsOf } from './face-strip-test-support'
import { wallFaceStrips, type FaceStrip, type StripReach } from './wall-face-strips'

const THIN = 114
const BRICK = 231
const THICK = 500

function wall(
  id: string,
  [x0, y0, x1, y1]: readonly [number, number, number, number],
  thickness = THIN,
): WallSceneNode {
  return {
    ...sampleWall,
    id: `wall:${id}`,
    path: linePath({ x: x0, y: y0 }, { x: x1, y: y1 }),
    thickness,
  }
}

const stripsOf = (walls: WallSceneNode[], reach: StripReach = { fromMm: 0, toMm: 50 }) =>
  wallFaceStrips(stripWallsOf(walls), reach, () => true)

function ringsOn(strips: FaceStrip[], wallId: string, side: 'left' | 'right') {
  const onSide = strips.filter((strip) => strip.wallId === wallId && strip.side === side)
  return sorted(onSide.map((strip) => strip.ring))
}

describe('the strips of a lone wall', () => {
  const lone = wall('a', [0, 0, 1000, 0])

  it('lie beside each face over the whole length', () => {
    const strips = stripsOf([lone])

    expect(strips).toHaveLength(2)
    expect(ringsOn(strips, 'a', 'left')).toEqual(
      sorted([ring([0, 57], [1000, 57], [1000, 107], [0, 107])]),
    )
    expect(ringsOn(strips, 'a', 'right')).toEqual(
      sorted([ring([0, -57], [1000, -57], [1000, -107], [0, -107])]),
    )
    expect(strips.map((strip) => strip.alongMm)).toEqual([500, 500])
  })

  it('start as far out from the face as the reach does', () => {
    const strips = stripsOf([lone], { fromMm: 50, toMm: 75 })

    expect(ringsOn(strips, 'a', 'left')).toEqual(
      sorted([ring([0, 107], [1000, 107], [1000, 132], [0, 132])]),
    )
  })

  it('are square to a sloped wall', () => {
    const strips = stripsOf([wall('a', [100, 200, 3100, 4200], 100)])

    expect(ringsOn(strips, 'a', 'left')).toEqual(
      sorted([ring([60, 230], [3060, 4230], [3020, 4260], [20, 260])]),
    )
    expect(ringsOn(strips, 'a', 'right')).toEqual(
      sorted([ring([140, 170], [3140, 4170], [3180, 4140], [180, 140])]),
    )
  })

  it('are none for a wall of no length', () => {
    expect(stripsOf([wall('a', [0, 0, 0, 0])])).toEqual([])
  })
})

describe('the strips at a right angle', () => {
  it.each([
    { eastThickness: THIN, northThickness: THIN },
    { eastThickness: THIN, northThickness: BRICK },
  ])(
    'share the mitered corner inside and outside walls $eastThickness and $northThickness mm thick',
    ({ eastThickness, northThickness }) => {
      const x = northThickness / 2
      const y = eastThickness / 2
      const strips = stripsOf([
        wall('east', [0, 0, 1000, 0], eastThickness),
        wall('north', [0, 0, 0, 1000], northThickness),
      ])

      expect(ringsOn(strips, 'east', 'left')).toEqual(
        sorted([ring([x, y], [1000, y], [1000, y + 50], [x + 50, y + 50])]),
      )
      expect(ringsOn(strips, 'north', 'right')).toEqual(
        sorted([ring([x, y], [x, 1000], [x + 50, 1000], [x + 50, y + 50])]),
      )
      expect(ringsOn(strips, 'east', 'right')).toEqual(
        sorted([ring([-x, -y], [1000, -y], [1000, -y - 50], [-x - 50, -y - 50])]),
      )
      expect(ringsOn(strips, 'north', 'left')).toEqual(
        sorted([ring([-x, -y], [-x, 1000], [-x - 50, 1000], [-x - 50, -y - 50])]),
      )
    },
  )
})

describe('the strips at a tee', () => {
  const strips = () =>
    stripsOf([wall('through', [-1000, 0, 1000, 0]), wall('stem', [0, 0, 0, 1000])])

  it('meet with no gap on the far side of the through wall', () => {
    expect(ringsOn(strips(), 'through', 'right')).toEqual(
      sorted([
        ring([-1000, -57], [0, -57], [0, -107], [-1000, -107]),
        ring([0, -57], [1000, -57], [1000, -107], [0, -107]),
      ]),
    )
  })

  it('end on the inner miters with the stem on its side', () => {
    expect(ringsOn(strips(), 'through', 'left')).toEqual(
      sorted([
        ring([-1000, 57], [-57, 57], [-107, 107], [-1000, 107]),
        ring([57, 57], [1000, 57], [1000, 107], [107, 107]),
      ]),
    )
    expect(ringsOn(strips(), 'stem', 'left')).toEqual(
      sorted([ring([-57, 57], [-57, 1000], [-107, 1000], [-107, 107])]),
    )
    expect(ringsOn(strips(), 'stem', 'right')).toEqual(
      sorted([ring([57, 57], [57, 1000], [107, 1000], [107, 107])]),
    )
  })
})

describe('the strips where a partition meets a thick wall', () => {
  const partition = wall('partition', [0, 0, 1000, 0])
  const reach = { fromMm: 0, toMm: 53 }

  it('stay out of the poche of the thick wall and of the partition at a tee', () => {
    const strips = stripsOf([wall('through', [0, -1000, 0, 1000], THICK), partition], reach)

    expect(ringsOn(strips, 'partition', 'left')).toEqual(
      sorted([ring([250, 57], [1000, 57], [1000, 110], [303, 110])]),
    )
    expect(ringsOn(strips, 'partition', 'right')).toEqual(
      sorted([ring([250, -57], [1000, -57], [1000, -110], [303, -110])]),
    )
    expect(ringsOn(strips, 'through', 'right')).toEqual(
      sorted([
        ring([250, -1000], [250, -57], [303, -110], [303, -1000]),
        ring([250, 57], [250, 1000], [303, 1000], [303, 110]),
      ]),
    )
    expect(ringsOn(strips, 'through', 'left')).toEqual(
      sorted([
        ring([-250, -1000], [-250, 0], [-303, 0], [-303, -1000]),
        ring([-250, 0], [-250, 1000], [-303, 1000], [-303, 0]),
      ]),
    )
  })

  it('stay out of the poche of the thick wall and of the partition at a corner', () => {
    const strips = stripsOf([wall('side', [0, -1000, 0, 0], THICK), partition], reach)

    expect(ringsOn(strips, 'partition', 'left')).toEqual(
      sorted([ring([-250, 57], [1000, 57], [1000, 110], [-303, 110])]),
    )
    expect(ringsOn(strips, 'partition', 'right')).toEqual(
      sorted([ring([250, -57], [1000, -57], [1000, -110], [303, -110])]),
    )
    expect(ringsOn(strips, 'side', 'left')).toEqual(
      sorted([ring([-250, -1000], [-250, 57], [-303, 110], [-303, -1000])]),
    )
    expect(ringsOn(strips, 'side', 'right')).toEqual(
      sorted([ring([250, -1000], [250, -57], [303, -110], [303, -1000])]),
    )
  })
})

describe('a face with no length left', () => {
  it('has no strip, such as a stub shorter than half the wall it stands on', () => {
    const strips = stripsOf([
      wall('through', [0, -1000, 0, 1000], THICK),
      wall('stub', [0, 0, 200, 0]),
    ])

    expect(strips.filter((strip) => strip.wallId === 'stub')).toEqual([])
    expect(strips.filter((strip) => strip.wallId === 'through')).toHaveLength(4)
  })
})
