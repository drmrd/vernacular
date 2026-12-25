import { describe, expect, it } from 'vitest'
import {
  EAST_END,
  FRONT,
  addSecondArmAfterSetting,
  kindsOf,
  openKinds,
  rectangle,
} from './porch-arm-shed-roof-test-support'

/** The corners where the edges in question start. The old front starts at `FRONT`. */
const NEW_FRONT_PIECE = '8100,-2100'
const MOVED_END = '10100,-2100'
const DEEPER_FRONT = '-100,-3600'

/** A roof needs an eave, so a gable on the front goes with an eave set on the east end. */
const GABLE_FRONT = kindsOf([FRONT, 'gable'], [EAST_END, 'eave'])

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
