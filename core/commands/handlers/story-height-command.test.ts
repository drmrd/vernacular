import { describe, expect, it } from 'vitest'
import { ruleBreaksOf } from '../../model/rule-breaks-of'
import type { Floor, Project } from '../../model/types'
import { createExtensionsFixture, FIXTURE_IDS } from '../testing/extensions-fixture'
import { projectDispatcher } from '../testing/sample-results'
import { setStoryHeight } from './project-commands'
import {
  ANNEX,
  ATTIC,
  CELLAR,
  CELLAR_WING,
  elevationsOf,
  floorAt,
  GROUND,
  LOW_HOUSE,
  planOf,
  SUB_CELLAR,
  THREE_STORIES,
  TWO_STORIES,
  UPPER,
  WING,
} from './story-height-test-support'

const INCH_MM = 25.4

/** A plan of `floors` after the story of `floorId` was given `height`. */
function raised(floors: readonly Floor[], floorId: string, height: number): Project {
  const project = planOf(floors)
  const outcome = projectDispatcher(project).dispatch(setStoryHeight(floorId, height))
  expect(outcome.status).toBe('applied')
  return project
}

type Move = [string, { floors: readonly Floor[]; edit: [string, number] }, [string, number][]]

describe('the story height of a floor at or above 0', () => {
  it.each<Move>([
    [
      'moves every higher floor, whatever the order of the list',
      { floors: [ATTIC, UPPER, GROUND], edit: ['ground', 3000] },
      [
        ['attic', 5688],
        ['upper', 3000],
        ['ground', 0],
      ],
    ],
    [
      'brings the higher floors down when the story gets lower',
      { floors: THREE_STORIES, edit: ['ground', 2500] },
      [
        ['ground', 0],
        ['upper', 2500],
        ['attic', 5188],
      ],
    ],
    [
      'leaves the floors under an upper story where they are',
      { floors: [CELLAR, ...THREE_STORIES], edit: ['upper', 3000] },
      [
        ['cellar', -2688],
        ['ground', 0],
        ['upper', 2688],
        ['attic', 5688],
      ],
    ],
    [
      'leaves a floor level with the edited one where it is',
      { floors: [GROUND, ANNEX, UPPER], edit: ['ground', 3000] },
      [
        ['ground', 0],
        ['annex', 0],
        ['upper', 3000],
      ],
    ],
    [
      'moves the floors at one elevation above together',
      { floors: [GROUND, UPPER, WING], edit: ['ground', 3000] },
      [
        ['ground', 0],
        ['upper', 3000],
        ['wing', 3000],
      ],
    ],
  ])('%s', (_what, { floors, edit: [floorId, height] }, expected) => {
    expect(elevationsOf(raised(floors, floorId, height))).toEqual(expected)
  })
})

describe('the story height of a floor below 0', () => {
  it.each<Move>([
    [
      'moves that floor down and leaves the floors above it',
      { floors: [CELLAR, ...TWO_STORIES], edit: ['cellar', 3000] },
      [
        ['cellar', -3000],
        ['ground', 0],
        ['upper', 2688],
      ],
    ],
    [
      'takes the basements under it along',
      { floors: [GROUND, SUB_CELLAR, UPPER, CELLAR], edit: ['cellar', 3000] },
      [
        ['ground', 0],
        ['sub-cellar', -5688],
        ['upper', 2688],
        ['cellar', -3000],
      ],
    ],
    [
      'leaves a basement over it where it is',
      { floors: [SUB_CELLAR, CELLAR, GROUND], edit: ['sub-cellar', 3000] },
      [
        ['sub-cellar', -5688],
        ['cellar', -2688],
        ['ground', 0],
      ],
    ],
    [
      'brings the floors up when the story gets lower',
      { floors: [SUB_CELLAR, CELLAR, GROUND], edit: ['cellar', 2500] },
      [
        ['sub-cellar', -5188],
        ['cellar', -2500],
        ['ground', 0],
      ],
    ],
    [
      'moves a floor level with the edited one too',
      { floors: [CELLAR, CELLAR_WING, GROUND], edit: ['cellar', 3000] },
      [
        ['cellar', -3000],
        ['cellar-wing', -3000],
        ['ground', 0],
      ],
    ],
  ])('%s', (_what, { floors, edit: [floorId, height] }, expected) => {
    expect(elevationsOf(raised(floors, floorId, height))).toEqual(expected)
  })
})

describe('the story height command', () => {
  it('changes the elevation of the floors it moves and nothing else, the ground level included', () => {
    const project = createExtensionsFixture()
    const expected = structuredClone(project)
    for (const floor of expected.floors) {
      if (floor.id === FIXTURE_IDS.upperFloor) floor.elevation = 3200
    }

    projectDispatcher(project).dispatch(setStoryHeight(FIXTURE_IDS.groundFloor, 3200))

    expect(project).toEqual(expected)
  })

  it('is one undo step, and redo brings the new elevations back', () => {
    const project = planOf(THREE_STORIES)
    const before = structuredClone(project)
    const dispatcher = projectDispatcher(project)
    dispatcher.dispatch(setStoryHeight('ground', 3000))
    const after = structuredClone(project)

    expect(dispatcher.history().map(({ description }) => description)).toEqual(['Set story height'])
    dispatcher.undo()
    expect(project).toEqual(before)
    dispatcher.redo()
    expect(project).toEqual(after)
  })

  it('ends as one undo step with the last value when a transaction replaces it', () => {
    const project = planOf(THREE_STORIES)
    const dispatcher = projectDispatcher(project)
    const transaction = dispatcher.begin('Story height')

    transaction.replace([setStoryHeight('ground', 3000)])
    transaction.replace([setStoryHeight('ground', 3200)])
    transaction.commit()

    expect(elevationsOf(project)).toEqual([
      ['ground', 0],
      ['upper', 3200],
      ['attic', 5888],
    ])
    expect(dispatcher.history()).toHaveLength(1)
  })
})

describe('the story height in inch values', () => {
  const inchStory = [floorAt('ground', INCH_MM), floorAt('upper', 101 * INCH_MM)]

  it('sets the story to the height given', () => {
    const [ground, upper] = raised(inchStory, 'ground', 120 * INCH_MM).floors

    expect((upper?.elevation ?? 0) - (ground?.elevation ?? 0)).toBeCloseTo(120 * INCH_MM)
  })

  // 25.4 plus 100 inches misses 101 inches by less than a trillionth of a millimeter.
  it.each<[string, readonly Floor[], number]>([
    ['the height the story already has, despite rounding', inchStory, 100 * INCH_MM],
    ['the height a broken story already has', LOW_HOUSE, 2400],
  ])('changes nothing and adds no undo step for %s', (_what, floors, height) => {
    const dispatcher = projectDispatcher(planOf(floors))

    const outcome = dispatcher.dispatch(setStoryHeight('ground', height))

    expect(outcome.status).toBe('unchanged')
    expect(dispatcher.history()).toEqual([])
  })
})

describe('the story height over two level floors that lie too low', () => {
  it('raises both together and leaves no broken rule', () => {
    expect(ruleBreaksOf(planOf(LOW_HOUSE))).not.toEqual([])

    const project = raised(LOW_HOUSE, 'ground', 2700)

    expect(elevationsOf(project)).toEqual([
      ['ground', 0],
      ['upper', 2700],
      ['wing', 2700],
    ])
    expect(ruleBreaksOf(project)).toEqual([])
  })

  it('takes a height that mends them part of the way', () => {
    expect(elevationsOf(raised(LOW_HOUSE, 'ground', 2450))).toEqual([
      ['ground', 0],
      ['upper', 2450],
      ['wing', 2450],
    ])
  })
})

describe('the story height at the least room for the floor above', () => {
  it('takes a story that leaves 50 mm', () => {
    expect(elevationsOf(raised(TWO_STORIES, 'ground', 2488))).toEqual([
      ['ground', 0],
      ['upper', 2488],
    ])
  })
})
