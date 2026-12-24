import { describe, expect, it } from 'vitest'
import type { Floor, UnitSystem } from '../../model/types'
import { rejectionOfOutcome } from '../testing/outcome-of'
import { projectDispatcher } from '../testing/sample-results'
import { setStoryHeight } from './project-commands'
import {
  CELLAR,
  GROUND,
  LOW_HOUSE,
  planOf,
  THREE_STORIES,
  TWO_STORIES,
  UPPER,
  WING,
} from './story-height-test-support'

const STORY_FIT_SENTENCE =
  'The ceiling of a story must leave room for the floor above. Lower the ceiling or make the story taller.'
const TOP_FLOOR_SENTENCE =
  'There is no floor above this one, so it has no story height. Add a floor above it first.'
const HEIGHT_SENTENCE = 'The story height must be above 0 and at most 100.00 m'
const GREATEST_HEIGHT_MM = 100_000

function expectRefused(floors: readonly Floor[], floorId: string, height: number) {
  const project = planOf(floors)
  const before = structuredClone(project)
  const dispatcher = projectDispatcher(project)

  const { rule, message } = rejectionOfOutcome(dispatcher.dispatch(setStoryHeight(floorId, height)))

  expect(project).toEqual(before)
  expect(dispatcher.history()).toEqual([])
  return { rule, message }
}

describe('the story height command refuses', () => {
  it.each(
    [0, -2688, -10_000, Number.NaN, Infinity].flatMap((height) => [
      { height, stories: 'two', floors: TWO_STORIES },
      { height, stories: 'three', floors: THREE_STORIES },
    ]),
  )('a height of $height on a house of $stories stories', ({ height, floors }) => {
    expect(expectRefused(floors, 'ground', height)).toEqual({
      rule: 'floor/height',
      message: HEIGHT_SENTENCE,
    })
  })

  it.each<[UnitSystem, string]>([
    ['metric', HEIGHT_SENTENCE],
    ['imperial', `The story height must be above 0 and at most 328'1"`],
  ])(
    'a height one millimeter past the greatest, in the unit of a %s project',
    (units, sentence) => {
      const project = planOf(TWO_STORIES)
      project.meta.units = units

      const outcome = projectDispatcher(project).dispatch(
        setStoryHeight('ground', GREATEST_HEIGHT_MM + 1),
      )

      expect(rejectionOfOutcome(outcome).message).toBe(sentence)
    },
  )

  it.each<[string, readonly Floor[], string]>([
    ['the top floor', THREE_STORIES, 'attic'],
    ['the only floor', [GROUND], 'ground'],
    ['a floor level with the top one', [GROUND, UPPER, WING], 'upper'],
    ['a basement with nothing over it', [CELLAR], 'cellar'],
  ])('%s, which has no floor above it', (_what, floors, floorId) => {
    expect(expectRefused(floors, floorId, 3000)).toEqual({
      rule: 'floor/no-floor-above',
      message: TOP_FLOOR_SENTENCE,
    })
  })

  it('a floor that the project does not have', () => {
    expect(expectRefused(TWO_STORIES, 'floor-nobody', 3000).rule).toBe('floor/missing')
  })

  it.each<[string, readonly Floor[], string]>([
    ['the ground floor', THREE_STORIES, 'ground'],
    ['a basement', [CELLAR, GROUND], 'cellar'],
  ])('a story of %s that leaves 49 mm for the floor above', (_what, floors, floorId) => {
    expect(expectRefused(floors, floorId, 2487)).toEqual({
      rule: 'floor/story-fit',
      message: STORY_FIT_SENTENCE,
    })
  })

  it('a height that brings two floors that already lie too low further down', () => {
    expect(expectRefused(LOW_HOUSE, 'ground', 2300).rule).toBe('floor/story-fit')
  })
})

describe('the story height command takes', () => {
  it('the greatest height that a ceiling can have', () => {
    const dispatcher = projectDispatcher(planOf(TWO_STORIES))

    const outcome = dispatcher.dispatch(setStoryHeight('ground', GREATEST_HEIGHT_MM))

    expect(outcome.status).toBe('applied')
  })
})
