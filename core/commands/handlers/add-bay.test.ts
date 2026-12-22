import { describe, expect, it } from 'vitest'
import { BAY_MESSAGES } from '../../bay/bay-messages'
import { SAMPLE_WINDOW, sampleBay, sampleBoxBay } from '../../bay/bay-test-support'
import type { Bay } from '../../model/bay'
import type { RuleName } from '../../model/rejection'
import type { Opening } from '../../model/types'
import { ADD_BAY, addBay } from './bay-commands'
import {
  GROUND_FLOOR_ID,
  bayDispatcher,
  doorOnHostWall,
  expectMessage,
  groundBays,
  projectWithBays,
  refusalOf,
} from './bay-commands-test-support'

const WIDE_WINDOW_MM = 5000

describe('addBay', () => {
  it('carries its type, its description, and the floor and bay it was given', () => {
    const bay = sampleBay()

    const command = addBay(GROUND_FLOOR_ID, bay)

    expect(command.type).toBe(ADD_BAY)
    expect(command.params).toEqual({ floorId: GROUND_FLOOR_ID, bay })
    expect(command.description).toBe('Add bay')
  })

  it('gives a floor with no bays a bays list that holds the new bay', () => {
    const project = projectWithBays()
    const bay = sampleBay()

    bayDispatcher(project).dispatch(addBay(GROUND_FLOOR_ID, bay))

    expect(groundBays(project)).toEqual([bay])
  })

  it('puts the new bay after the bays already on the floor', () => {
    const first = sampleBay({ id: 'bay-first', position: 1500 })
    const project = projectWithBays({ ground: [first] })

    bayDispatcher(project).dispatch(addBay(GROUND_FLOOR_ID, sampleBay({ id: 'bay-second' })))

    expect(groundBays(project)?.map((bay) => bay.id)).toEqual(['bay-first', 'bay-second'])
  })

  it('leaves the other floor as it was', () => {
    const project = projectWithBays()
    const upperBefore = project.floors[1]

    bayDispatcher(project).dispatch(addBay(GROUND_FLOOR_ID, sampleBay()))

    expect(project.floors[1]).toBe(upperBefore)
  })

  it('allows a bay that stands directly beside an opening', () => {
    const project = projectWithBays({ openings: [doorOnHostWall(1400, 800)] })

    bayDispatcher(project).dispatch(addBay(GROUND_FLOOR_ID, sampleBay({ position: 3000 })))

    expect(groundBays(project)?.map((bay) => bay.id)).toEqual(['bay-1'])
  })

  it.each([
    ['a box bay whose sides are 300 long', sampleBoxBay({ depth: 300 })],
    ['a canted bay whose front is 300 long', sampleBay({ width: 1200, depth: 450 })],
  ])('adds %s, too short for a window, and keeps the setting of every facet', (_, bay) => {
    const project = projectWithBays()

    bayDispatcher(project).dispatch(addBay(GROUND_FLOOR_ID, bay))

    expect(groundBays(project)).toEqual([bay])
  })

  it('keeps a jamb of 150 at each end of a facet window on a bay with no default window', () => {
    const bayWithFrontWindow = (width: number): Bay => {
      const bay = sampleBay({ facets: [{}, { window: { ...SAMPLE_WINDOW, width } }, {}] })
      delete bay.glazing
      return bay
    }
    const project = projectWithBays()

    bayDispatcher(project).dispatch(addBay(GROUND_FLOOR_ID, bayWithFrontWindow(1200 - 2 * 150)))
    expect(groundBays(project)?.map((bay) => bay.id)).toEqual(['bay-1'])

    const rejection = refusalOf(
      bayDispatcher(projectWithBays()),
      addBay(GROUND_FLOOR_ID, bayWithFrontWindow(1200 - 2 * 150 + 1)),
    )
    expectMessage(rejection, BAY_MESSAGES.windowTooWideForTheFacet)
  })

  it('takes the bay back with one undo, leaving no bays key, and restores it with one redo', () => {
    const project = projectWithBays()
    const dispatcher = bayDispatcher(project)
    dispatcher.dispatch(addBay(GROUND_FLOOR_ID, sampleBay()))

    dispatcher.undo()
    expect('bays' in (project.floors[0] ?? {})).toBe(false)

    dispatcher.redo()
    expect(groundBays(project)?.map((bay) => bay.id)).toEqual(['bay-1'])
  })
})

function withWideWindow(bay: Bay): Bay {
  const [front, ...rest] = bay.facets ?? []
  if (!front?.window) throw new Error('The sample bay has a window on its first facet')
  return { ...bay, facets: [{ window: { ...front.window, width: WIDE_WINDOW_MM } }, ...rest] }
}

const REFUSED_COMMANDS: {
  label: string
  floorId: string
  bay: Bay
  ground: Bay[]
  upper?: Bay[]
  openings: Opening[]
  rule: RuleName
  message: RegExp | string
}[] = [
  {
    label: 'a floor id that does not exist',
    floorId: 'floor-missing',
    bay: sampleBay(),
    ground: [],
    openings: [],
    rule: 'floor/missing',
    message: /Floor floor-missing does not exist/,
  },
  {
    label: 'a host wall that is not on the floor',
    floorId: GROUND_FLOOR_ID,
    bay: sampleBay({ hostWallId: 'wall-missing' }),
    ground: [],
    openings: [],
    rule: 'bay/host-wall',
    message: BAY_MESSAGES.hostWallMissing,
  },
  {
    label: 'a bay that is too narrow',
    floorId: GROUND_FLOOR_ID,
    bay: sampleBay({ width: 100 }),
    ground: [],
    openings: [],
    rule: 'bay/width',
    message: BAY_MESSAGES.widthTooSmall,
  },
  {
    label: 'a bay that does not fit on its wall',
    floorId: GROUND_FLOOR_ID,
    bay: sampleBay({ position: 7900 }),
    ground: [],
    openings: [],
    rule: 'bay/on-the-wall',
    message: BAY_MESSAGES.notOnTheWall,
  },
  {
    label: 'a bay across an opening',
    floorId: GROUND_FLOOR_ID,
    bay: sampleBay(),
    ground: [],
    openings: [doorOnHostWall(4000, 900)],
    rule: 'bay/clear-span',
    message: BAY_MESSAGES.acrossAnOpening,
  },
  {
    label: 'a bay across another bay',
    floorId: GROUND_FLOOR_ID,
    bay: sampleBay({ id: 'bay-second', position: 5000 }),
    ground: [sampleBay()],
    openings: [],
    rule: 'bay/clear-span',
    message: BAY_MESSAGES.acrossAnotherBay,
  },
  {
    label: 'a window too wide for its facet',
    floorId: GROUND_FLOOR_ID,
    bay: withWideWindow(sampleBay()),
    ground: [],
    openings: [],
    rule: 'bay/window-width',
    message: BAY_MESSAGES.windowTooWideForTheFacet,
  },
  {
    label: 'a bay id that is already a bay on the floor',
    floorId: GROUND_FLOOR_ID,
    bay: sampleBay({ position: 1500 }),
    ground: [sampleBay()],
    openings: [],
    rule: 'bay/id-taken',
    message: /Bay id bay-1 is already on floor floor-ground/,
  },
  {
    label: 'a bay id that is already a bay on another floor',
    floorId: GROUND_FLOOR_ID,
    bay: sampleBay(),
    ground: [],
    upper: [sampleBay()],
    openings: [],
    rule: 'bay/id-taken',
    message: /Bay id bay-1 is already on floor floor-upper/,
  },
]

describe('addBay refusals', () => {
  it.each(REFUSED_COMMANDS)(
    'refuses $label and leaves the project as it was',
    ({ floorId, bay, ground, upper = [], openings, rule, message }) => {
      const project = projectWithBays({ ground, upper, openings })
      const before = structuredClone(project)

      const rejection = refusalOf(bayDispatcher(project), addBay(floorId, bay))

      expect(rejection.rule).toBe(rule)
      expectMessage(rejection, message)
      expect(project).toEqual(before)
    },
  )

  it('names a different message for each of the rules', () => {
    const messages = [
      BAY_MESSAGES.hostWallMissing,
      BAY_MESSAGES.widthTooSmall,
      BAY_MESSAGES.notOnTheWall,
      BAY_MESSAGES.acrossAnOpening,
      BAY_MESSAGES.acrossAnotherBay,
      BAY_MESSAGES.windowTooWideForTheFacet,
    ]

    expect(new Set(messages).size).toBe(messages.length)
  })
})
