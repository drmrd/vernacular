import { describe, expect, it } from 'vitest'
import type { Point } from '../../core'
import { ring } from '../plan/face-strip-test-support'
import { CEILING } from '../plan/finish-areas-section-fixtures-test-support'
import type { CeilingPlan } from './ceiling-plan'
import { startingShapes } from './finish-area-shapes'

/** The sixth and last try at two thirds of the inset before, from a first inset of 500. */
const LAST_TRY_MM = 500 * (2 / 3) ** 5

/** The ceiling of a room with these corners, counterclockwise, and a wall along each side. */
function ceilingOf(outline: readonly Point[]): CeilingPlan {
  const walls = outline.map((from, index) => {
    const to = outline[(index + 1) % outline.length]!
    const face = { wallId: `wall-${index}`, side: 'left' as const }
    const lengthMm = Math.hypot(to.x - from.x, to.y - from.y)
    return { from, to, face, name: `Wall ${index + 1}`, lengthMm }
  })
  return { outline, holes: [], walls }
}

function panelOn(ceiling: CeilingPlan) {
  const panel = startingShapes('room-ceiling').find(({ id }) => id === 'panel')!
  return panel.parts({ faces: [], ceiling })
}

/** How far from its wall each corner of the only outline is stored. */
function insetsOf(ceiling: CeilingPlan): number[] {
  const [part, ...others] = panelOn(ceiling)
  if (part?.kind !== 'ceiling-outline' || others.length > 0) throw new Error('expected one outline')
  return part.corners.map(({ inMm }) => inMm!)
}

describe('the panel of a ceiling', () => {
  it('stands 600 from the walls where it fits there', () => {
    expect(insetsOf(CEILING)).toEqual([600, 600, 600, 600])
  })

  it('takes the sixth try, at two thirds of the inset each time, when no earlier one fits', () => {
    const notched = ring([0, 0], [3500, 0], [3500, -2000], [5000, -2000], [1000, 4500], [0, 4500])

    const insets = insetsOf(ceilingOf(notched))

    expect(insets).toHaveLength(6)
    for (const inMm of insets) expect(inMm).toBeCloseTo(LAST_TRY_MM, 1)
  })

  it('is not made when the sixth try does not fit either', () => {
    const narrowNotched = ring(
      [0, 0],
      [4000, 0],
      [4000, -2000],
      [5000, -2000],
      [2000, 4500],
      [0, 4500],
    )

    expect(panelOn(ceilingOf(narrowNotched))).toEqual([])
  })
})
