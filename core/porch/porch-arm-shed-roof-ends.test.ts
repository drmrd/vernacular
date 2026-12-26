import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import {
  EAST_END,
  FRONT,
  WEST_END,
  addArm,
  addArmAfterSetting,
  drawnPorch,
  kindsOf,
  openKinds,
  projectWithShed,
  rectangle,
  type OpenKinds,
} from './porch-arm-shed-roof-test-support'
import { acceptedPorch } from './porch-rules'

function corners(...points: [number, number][]): Point[] {
  return points.map(([x, y]) => ({ x, y }))
}

type BayCorners = { arm: Point[]; drawn: Point[] }

/** A bay on the middle of a porch end, its outline with the bay, and the roof edges of that. */
const END_BAYS: [string, BayCorners, OpenKinds][] = [
  [
    'the east end',
    {
      arm: rectangle([8100, -1500], [9600, -800]),
      drawn: corners(
        [-100, -2100],
        [8100, -2100],
        [8100, -1500],
        [9600, -1500],
        [9600, -800],
        [8100, -800],
        [8100, -100],
        [-100, -100],
      ),
    },
    kindsOf(
      [FRONT, 'eave'],
      [EAST_END, 'gable'],
      ['8100,-1500', 'eave'],
      ['9600,-1500', 'eave'],
      ['9600,-800', 'eave'],
      ['8100,-800', 'gable'],
      [WEST_END, 'gable'],
    ),
  ],
  [
    'the west end',
    {
      arm: rectangle([-1600, -1500], [-100, -800]),
      drawn: corners(
        [-100, -2100],
        [8100, -2100],
        [8100, -100],
        [-100, -100],
        [-100, -800],
        [-1600, -800],
        [-1600, -1500],
        [-100, -1500],
      ),
    },
    kindsOf(
      [FRONT, 'eave'],
      [EAST_END, 'gable'],
      [WEST_END, 'gable'],
      ['-100,-800', 'eave'],
      ['-1600,-800', 'eave'],
      ['-1600,-1500', 'eave'],
      ['-100,-1500', 'gable'],
    ),
  ],
]

describe('a bay on the middle of a shed porch end', () => {
  it.each(END_BAYS)(
    'is joined as an arm on %s, with a gable on both pieces of that end',
    (_end, { arm }, expected) => {
      const { outline } = addArm(projectWithShed(), arm)

      expect(openKinds(outline)).toStrictEqual(expected)
    },
  )

  it.each(END_BAYS)(
    'is accepted when the porch is drawn with it on %s',
    (_end, { drawn }, expected) => {
      const porch = drawnPorch(drawn)

      expect(openKinds(porch.outline)).toStrictEqual(expected)
      expect(acceptedPorch(porch)).toBeDefined()
    },
  )
})

const LONGER_TO_THE_EAST = rectangle([8100, -2100], [10100, -100])
const LONGER_TO_THE_WEST = rectangle([-2100, -2100], [-100, -100])

type SetAndExpected = { chosen: OpenKinds; expected: OpenKinds }

describe('a longer front that moves an end of a shed porch outward', () => {
  it.each<[string, Point[], SetAndExpected]>([
    [
      'the east end, with a gable set on the front',
      LONGER_TO_THE_EAST,
      {
        chosen: kindsOf([FRONT, 'gable'], [EAST_END, 'eave']),
        expected: kindsOf([FRONT, 'gable'], ['10100,-2100', 'eave'], [WEST_END, 'gable']),
      },
    ],
    [
      'the east end, with the front still an eave',
      LONGER_TO_THE_EAST,
      {
        chosen: kindsOf([EAST_END, 'eave']),
        expected: kindsOf([FRONT, 'eave'], ['10100,-2100', 'eave'], [WEST_END, 'gable']),
      },
    ],
    [
      'the west end, with a gable set on the front',
      LONGER_TO_THE_WEST,
      {
        chosen: kindsOf([FRONT, 'gable'], [WEST_END, 'eave']),
        expected: kindsOf(['-2100,-2100', 'gable'], [EAST_END, 'gable'], ['-2100,-100', 'eave']),
      },
    ],
    [
      'the west end, with the front still an eave',
      LONGER_TO_THE_WEST,
      {
        chosen: kindsOf([WEST_END, 'eave']),
        expected: kindsOf(['-2100,-2100', 'eave'], [EAST_END, 'gable'], ['-2100,-100', 'eave']),
      },
    ],
  ])('keeps the eave that was set on %s', (_end, arm, { chosen, expected }) => {
    const { outline } = addArmAfterSetting(arm, chosen)

    expect(openKinds(outline)).toStrictEqual(expected)
  })
})

describe('an arm that splits an edge of a shed porch whose roof edge was set', () => {
  it.each<[string, Point[], SetAndExpected]>([
    [
      'the east end, set to an eave',
      rectangle([8100, -1500], [9600, -800]),
      {
        chosen: kindsOf([EAST_END, 'eave']),
        expected: kindsOf(
          [FRONT, 'eave'],
          [EAST_END, 'eave'],
          ['8100,-1500', 'eave'],
          ['9600,-1500', 'eave'],
          ['9600,-800', 'eave'],
          ['8100,-800', 'eave'],
          [WEST_END, 'gable'],
        ),
      },
    ],
    [
      'the front, set to a gable',
      rectangle([3000, -3600], [5000, -2100]),
      {
        chosen: kindsOf([FRONT, 'gable'], [EAST_END, 'eave']),
        expected: kindsOf(
          [FRONT, 'gable'],
          ['3000,-2100', 'eave'],
          ['3000,-3600', 'eave'],
          ['5000,-3600', 'eave'],
          ['5000,-2100', 'gable'],
          [EAST_END, 'eave'],
          [WEST_END, 'gable'],
        ),
      },
    ],
  ])('keeps that kind on both pieces of %s', (_edge, arm, { chosen, expected }) => {
    const { outline } = addArmAfterSetting(arm, chosen)

    expect(openKinds(outline)).toStrictEqual(expected)
  })
})
