import { describe, expect, it } from 'vitest'
import { deriveRoofGeometry } from '../index'
import type { RoofLine } from './roof-lines'
import { isSameLineSet, type PlanLine } from './roof-samples-test-support'
import { between, joinedLinesOf } from './joined-roof-lines-test-support'
import { oneStory } from './joined-roof-samples-test-support'
import { gambrelRoof, mansardRoof } from './two-plane-roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }

/** The lines of one kind; the kind is a plain string so the helper names kinds not yet typed. */
function ofKind(lines: readonly RoofLine[], kind: string): PlanLine[] {
  return lines.filter((line) => String(line.kind) === kind)
}

const MANSARD_EAVES = [
  between([0, 0, 3000], [10000, 0, 3000]),
  between([10000, 0, 3000], [10000, 8000, 3000]),
  between([10000, 8000, 3000], [0, 8000, 3000]),
  between([0, 8000, 3000], [0, 0, 3000]),
]
const MANSARD_LOWER_HIPS = [
  between([0, 0, 3000], [1000, 1000, 5000]),
  between([10000, 0, 3000], [9000, 1000, 5000]),
  between([10000, 8000, 3000], [9000, 7000, 5000]),
  between([0, 8000, 3000], [1000, 7000, 5000]),
]
const MANSARD_BREAKS = [
  between([1000, 1000, 5000], [9000, 1000, 5000]),
  between([9000, 1000, 5000], [9000, 7000, 5000]),
  between([9000, 7000, 5000], [1000, 7000, 5000]),
  between([1000, 7000, 5000], [1000, 1000, 5000]),
]
const MANSARD_UPPER_HIPS = [
  between([1000, 1000, 5000], [4000, 4000, 6500]),
  between([9000, 1000, 5000], [6000, 4000, 6500]),
  between([9000, 7000, 5000], [6000, 4000, 6500]),
  between([1000, 7000, 5000], [4000, 4000, 6500]),
]
const MANSARD_RIDGES = [between([4000, 4000, 6500], [6000, 4000, 6500])]

const GAMBREL_EAVES = [
  between([0, 0, 3000], [10000, 0, 3000]),
  between([10000, 8000, 3000], [0, 8000, 3000]),
]
/** Each gable end is topped by four rakes: two up the lower slope and two up the upper slope. */
const GAMBREL_RAKES = [
  between([10000, 0, 3000], [10000, 1000, 5000]),
  between([10000, 1000, 5000], [10000, 4000, 6500]),
  between([10000, 4000, 6500], [10000, 7000, 5000]),
  between([10000, 7000, 5000], [10000, 8000, 3000]),
  between([0, 0, 3000], [0, 1000, 5000]),
  between([0, 1000, 5000], [0, 4000, 6500]),
  between([0, 4000, 6500], [0, 7000, 5000]),
  between([0, 7000, 5000], [0, 8000, 3000]),
]
const GAMBREL_BREAKS = [
  between([0, 1000, 5000], [10000, 1000, 5000]),
  between([0, 7000, 5000], [10000, 7000, 5000]),
]
const GAMBREL_RIDGES = [between([0, 4000, 6500], [10000, 4000, 6500])]

describe('the lines of a mansard', () => {
  const lines = deriveRoofGeometry(mansardRoof(), FLOOR).lines

  it('are four eaves, four lower hips, four breaks, four upper hips, and one ridge', () => {
    expect(isSameLineSet(ofKind(lines, 'eave'), MANSARD_EAVES)).toBe(true)
    expect(
      isSameLineSet(ofKind(lines, 'hip'), [...MANSARD_LOWER_HIPS, ...MANSARD_UPPER_HIPS]),
    ).toBe(true)
    expect(isSameLineSet(ofKind(lines, 'break'), MANSARD_BREAKS)).toBe(true)
    expect(isSameLineSet(ofKind(lines, 'ridge'), MANSARD_RIDGES)).toBe(true)
    expect(lines).toHaveLength(
      MANSARD_EAVES.length +
        MANSARD_LOWER_HIPS.length +
        MANSARD_BREAKS.length +
        MANSARD_UPPER_HIPS.length +
        MANSARD_RIDGES.length,
    )
  })

  it('keep the break lines when the roof is joined with no other roof', () => {
    const joined = joinedLinesOf(oneStory([mansardRoof()]), mansardRoof().id)

    expect(isSameLineSet(ofKind(joined, 'break'), MANSARD_BREAKS)).toBe(true)
  })
})

describe('the lines of a gambrel', () => {
  const lines = deriveRoofGeometry(gambrelRoof(), FLOOR).lines

  it('are two eaves, eight rakes, two breaks, and one ridge', () => {
    expect(isSameLineSet(ofKind(lines, 'eave'), GAMBREL_EAVES)).toBe(true)
    expect(isSameLineSet(ofKind(lines, 'rake'), GAMBREL_RAKES)).toBe(true)
    expect(isSameLineSet(ofKind(lines, 'break'), GAMBREL_BREAKS)).toBe(true)
    expect(isSameLineSet(ofKind(lines, 'ridge'), GAMBREL_RIDGES)).toBe(true)
    expect(lines).toHaveLength(
      GAMBREL_EAVES.length + GAMBREL_RAKES.length + GAMBREL_BREAKS.length + GAMBREL_RIDGES.length,
    )
  })

  it('keep the break lines when the roof is joined with no other roof', () => {
    const joined = joinedLinesOf(oneStory([gambrelRoof()]), gambrelRoof().id)

    expect(isSameLineSet(ofKind(joined, 'break'), GAMBREL_BREAKS)).toBe(true)
  })
})
