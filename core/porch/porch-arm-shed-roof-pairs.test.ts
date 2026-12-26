import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import {
  EAST_END,
  FRONT,
  WEST_END,
  addSecondArmAfterSetting,
  kindsOf,
  openKinds,
  rectangle,
  type OpenKinds,
} from './porch-arm-shed-roof-test-support'

/** The corners where the edges in question start. The old front starts at `FRONT`. */
const NEW_FRONT_PIECE = '8100,-2100'
const MOVED_END = '10100,-2100'
const DEEPER_FRONT = '-100,-3600'

/** A roof needs an eave, so a gable on the front goes with an eave set on the east end. */
const GABLE_FRONT = kindsOf([FRONT, 'gable'], [EAST_END, 'eave'])
const GABLE_FRONT_EAVE_WEST = kindsOf([FRONT, 'gable'], [WEST_END, 'eave'])

interface SecondArmCase {
  arms: [Point[], Point[]]
  set: OpenKinds
  expected: OpenKinds
}

describe('a second arm on a shed porch with a gable set on its front', () => {
  it('gets that gable on its piece of the front line', () => {
    const { outline } = addSecondArmAfterSetting(
      [rectangle([6000, -3600], [8100, -2100]), rectangle([8100, -2100], [10100, 4000])],
      GABLE_FRONT,
    )

    const kinds = openKinds(outline)
    expect([kinds.get(FRONT), kinds.get(NEW_FRONT_PIECE)]).toStrictEqual(['gable', 'gable'])
  })

  it('keeps the front a gable and gives the moved end an eave, not a second gable', () => {
    const { outline } = addSecondArmAfterSetting(
      [rectangle([8100, -2100], [10100, -800]), rectangle([8100, -800], [10100, -100])],
      GABLE_FRONT,
    )

    const kinds = openKinds(outline)
    expect([kinds.get(FRONT), kinds.get(MOVED_END)]).toStrictEqual(['gable', 'eave'])
  })

  it('gets the starting eave on the front when no other edge can be an eave', () => {
    const { outline } = addSecondArmAfterSetting(
      [rectangle([8100, -1500], [9600, -100]), rectangle([-100, -3600], [9600, -1500])],
      GABLE_FRONT,
    )

    expect(openKinds(outline).get(DEEPER_FRONT)).toBe('eave')
  })
})

describe('a second arm whose kept roof edges cannot be roofed', () => {
  it.each<[string, SecondArmCase]>([
    [
      'the front still a gable, where the edges as they are give each roof body an eave',
      {
        arms: [rectangle([3000, -3600], [11600, -800]), rectangle([8100, -2100], [11600, -100])],
        set: GABLE_FRONT,
        expected: kindsOf([FRONT, 'gable'], ['11600,-3600', 'eave']),
      },
    ],
    [
      'the starting eave, where the edges as they are leave a roof body without one',
      {
        arms: [rectangle([3000, -1500], [10100, -100]), rectangle([-3600, -2100], [11600, -1500])],
        set: GABLE_FRONT,
        expected: kindsOf(['-3600,-2100', 'eave']),
      },
    ],
    [
      'an eave along the whole front, where the edges as they are give one slope two kinds',
      {
        arms: [rectangle([-100, -5000], [5000, 2000]), rectangle([-3600, -2100], [5000, -100])],
        set: GABLE_FRONT_EAVE_WEST,
        expected: kindsOf(['-3600,-2100', 'eave'], ['5000,-2100', 'eave']),
      },
    ],
  ])('is accepted with %s', (_outcome, { arms, set, expected }) => {
    const kinds = openKinds(addSecondArmAfterSetting(arms, set).outline)

    const corners = [...expected.keys()]
    expect(new Map(corners.map((corner) => [corner, kinds.get(corner)]))).toStrictEqual(expected)
  })
})
