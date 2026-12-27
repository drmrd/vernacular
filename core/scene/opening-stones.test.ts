import { describe, expect, it } from 'vitest'
import { UPPER_FLOOR_ID, houseProject } from '../bay/bay-house-test-support'
import {
  colorFromHex,
  isMasonryMaterial,
  openingStoneStatesOfGraph,
  solidTreatment,
  tiledImageTreatment,
} from '../index'
import type { SurfaceRef, SurfaceTreatment } from '../index'
import {
  GROUND,
  PLAIN,
  stoneStory,
  cladding,
  doorWith,
  expectedState,
  graphOf,
  paintOf,
  projectOf,
  stateOf,
  statesFromParts,
  statesOf,
  storyOf,
  storyPaint,
  windowWith,
} from './opening-stones-test-support'
import { HOUSE_WALLS, wall } from './outdoor-faces-test-support'

const OWN_CLADDING: SurfaceRef = {
  kind: 'wall-face',
  wallId: 'south',
  side: 'right',
  region: 'exterior',
}
const WHOLE_SIDE: SurfaceRef = { kind: 'wall-face', wallId: 'south', side: 'right' }
const STORY: SurfaceRef = { kind: 'story-exterior', floorId: GROUND }
const IMAGE = { scope: 'project', contentHash: 'abc123' } as const
const UNKNOWN_PATTERN: SurfaceTreatment = {
  kind: 'pattern',
  patternId: 'not-registered',
  scale: 1,
  colors: [],
}
const STONE = { kind: 'stone' } as const
const NONE = { kind: 'none' } as const

describe('isMasonryMaterial', () => {
  it.each([
    ['brick', true],
    ['stone', true],
    ['stucco', false],
    ['wood', false],
  ] as const)('answers for %s with %s', (material, expected) => {
    expect(isMasonryMaterial(material)).toBe(expected)
  })
})

describe('the stones of an opening by the cladding of its outdoor face', () => {
  it('are a sill and a lintel under a story in coursed stone', () => {
    const project = projectOf({ paint: stoneStory() })

    const states = openingStoneStatesOfGraph(graphOf(project), project.paint)

    expect(stateOf(states)).toEqual(expectedState(PLAIN))
    expect(statesFromParts(project)).toEqual(states)
  })

  it.each([
    ['a story in clapboard', storyPaint(cladding('clapboard'))],
    ['a story in stucco', storyPaint(cladding('stucco'))],
    ['a story in a solid color', storyPaint(solidTreatment(colorFromHex('#884433'), 'matte'))],
    [
      'a story with an image',
      storyPaint(tiledImageTreatment(IMAGE, { tint: colorFromHex('#fff') })),
    ],
    ['a pattern that the cladding registry does not hold', storyPaint(UNKNOWN_PATTERN)],
    ['no paint at all', undefined],
  ])('are none for %s', (_, paint) => {
    const states = statesOf({ paint })

    expect(stateOf(states)).toEqual(expectedState({ masonry: false }))
  })

  it.each([
    [
      'its own clapboard over a story in stone',
      paintOf([STORY, cladding('coursed-stone')], [OWN_CLADDING, cladding('clapboard')]),
      { masonry: false },
    ],
    [
      'its own stone over a story in clapboard',
      paintOf([STORY, cladding('clapboard')], [OWN_CLADDING, cladding('coursed-stone')]),
      PLAIN,
    ],
    ['stone on the whole side only', paintOf([WHOLE_SIDE, cladding('coursed-stone')]), PLAIN],
    [
      'stone on the story of another floor',
      storyPaint(cladding('coursed-stone'), UPPER_FLOOR_ID),
      { masonry: false },
    ],
  ])('follow what the face draws for %s', (_, paint, expected) => {
    const states = statesOf({ paint })

    expect(stateOf(states)).toEqual(expectedState(expected))
  })

  it('are found for each story from its own walls and cladding', () => {
    const upperWalls = HOUSE_WALLS.map((below) => ({ ...below, id: `upper-${below.id}` }))
    const upperWindow = windowWith({ id: 'upper-window', hostWallId: 'upper-south' })
    const project = {
      ...houseProject(storyOf([windowWith()]), storyOf([upperWindow], upperWalls, UPPER_FLOOR_ID)),
      paint: storyPaint(cladding('coursed-stone'), UPPER_FLOOR_ID),
    }

    const states = openingStoneStatesOfGraph(graphOf(project), project.paint)

    expect(stateOf(states)).toEqual(expectedState({ masonry: false }))
    expect(stateOf(states, 'upper-window')).toEqual(expectedState(PLAIN))
  })
})

describe('the stones of an opening with a stored part or of a door', () => {
  it('leave out a sill that is stored as none under stone', () => {
    const states = statesOf({ openings: [windowWith({ sill: NONE })], paint: stoneStory() })

    expect(stateOf(states)).toEqual(expectedState({ stored: { sill: NONE }, lintel: [-600, 600] }))
  })

  it('give a lintel that is stored as stone with no paint', () => {
    const states = statesOf({ openings: [windowWith({ lintel: STONE })] })

    expect(stateOf(states)).toEqual(
      expectedState({ masonry: false, stored: { lintel: STONE }, lintel: [-600, 600] }),
    )
  })

  it('are a lintel only over a door under stone', () => {
    const states = statesOf({ openings: [doorWith({ width: 1000 })], paint: stoneStory() })

    expect(stateOf(states, 'door')).toEqual(
      expectedState({
        type: 'single-swing-door',
        lintel: [-600, 600],
        up: { lintel: [2032, 2235] },
      }),
    )
  })
})

describe('the side of the wall that takes the stones', () => {
  it('is the left side of a wall that is drawn the other way', () => {
    const turned = wall('south', { x: 6000, y: 0 }, { x: 0, y: 0 })
    const project = projectOf({ walls: [turned, ...HOUSE_WALLS.slice(1)], paint: stoneStory() })

    const states = openingStoneStatesOfGraph(graphOf(project), project.paint)

    expect(stateOf(states)).toEqual(expectedState({ side: 'left', ...PLAIN }))
    expect(statesFromParts(project)).toEqual(states)
  })

  it.each([
    ['nothing stored', {}],
    ['both parts stored as stone', { sill: STONE, lintel: STONE }],
  ])('is none for a door of a partition with %s', (_, stored) => {
    const partition = wall('partition', { x: 3000, y: 0 }, { x: 3000, y: 4000 })
    const openings = [
      windowWith({ position: 1500 }),
      doorWith({ hostWallId: 'partition', position: 2000, ...stored }),
    ]

    const states = statesOf({ openings, walls: [...HOUSE_WALLS, partition], paint: stoneStory() })

    expect([...states.keys()]).toEqual(['opening:w'])
  })
})
