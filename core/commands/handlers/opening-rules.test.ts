import { describe, expect, it } from 'vitest'
import { createEmptyProject, createFloor, createOpening, createWall } from '../../model/factories'
import type { Opening, Point, Project, UnitSystem } from '../../model/types'
import { clampedOpeningPlacement, MIN_OPENING_WIDTH_MM } from '../../topology/openings'
import type { ProjectCommand } from '../project-command-map'
import { rejectionOfOutcome } from '../testing/outcome-of'
import { projectDispatcher } from '../testing/sample-results'
import {
  flipOpening,
  moveOpening,
  placeOpening,
  resizeOpening,
  resizeOpeningEdge,
} from './opening-commands'

const FLOOR = 'ground'
const HOST_WALL = 'slanted'
const DOOR_WIDTH_MM = 900
const HALF_DOOR_MM = DOOR_WIDTH_MM / 2
// The wall runs from the origin to here, so it is 8000 long and along neither plan axis.
const WALL_END: Point = { x: 4800, y: 6400 }
const WALL_LENGTH_MM = 8000

function door(id: string, position: number, width = DOOR_WIDTH_MM): Opening {
  return createOpening({ id, type: 'single-swing-door', hostWallId: HOST_WALL, position, width })
}

/** An invented plan of one wall from the origin to `end`, with the openings given. */
function planWith(openings: Opening[] = [], end: Point = WALL_END): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, end, { id: HOST_WALL })
  const floor = createFloor('Ground', { id: FLOOR, walls: [wall] })
  project.floors = [{ ...floor, openings }]
  return project
}

function resized(openingId: string, changes: { width?: number; height?: number }) {
  const { width, height, sillHeight } = door(openingId, 0)
  return resizeOpening(FLOOR, openingId, { width, height, sillHeight, ...changes })
}

function expectRefused(project: Project, command: ProjectCommand): void {
  const before = structuredClone(project)
  const dispatcher = projectDispatcher(project)

  const rejection = rejectionOfOutcome(dispatcher.dispatch(command))

  expect(rejection.rule).toBe('opening/within-wall')
  expect(rejection.message).toMatch(/wall/i)
  expect(project).toEqual(before)
  expect(dispatcher.history()).toEqual([])
}

function statusOf(project: Project, command: ProjectCommand): string {
  return projectDispatcher(project).dispatch(command).status
}

describe('placing an opening', () => {
  it.each([
    ['past the end of its wall', door('door-added', WALL_LENGTH_MM - 200)],
    ['before the start of its wall', door('door-added', 200)],
    ['wholly beyond the end of its wall', door('door-added', WALL_LENGTH_MM + 1000)],
    ['wider than its wall', door('door-added', WALL_LENGTH_MM / 2, WALL_LENGTH_MM + 1000)],
  ])('%s is refused and keeps the project', (_where, added) => {
    expectRefused(planWith(), placeOpening(FLOOR, added))
  })

  it.each([
    ['flush with the start of its wall', door('door-added', HALF_DOOR_MM)],
    ['flush with the end of its wall', door('door-added', WALL_LENGTH_MM - HALF_DOOR_MM)],
    ['as wide as its wall', door('door-added', WALL_LENGTH_MM / 2, WALL_LENGTH_MM)],
  ])('%s is applied', (_where, added) => {
    expect(statusOf(planWith(), placeOpening(FLOOR, added))).toBe('applied')
  })

  it.each([
    [{ x: 3000, y: 1000 }, -5000, DOOR_WIDTH_MM],
    [{ x: 3000, y: 1000 }, 9000, DOOR_WIDTH_MM],
    [{ x: 7000, y: 3000 }, 9000, DOOR_WIDTH_MM],
    [{ x: 7000, y: 3000 }, 0, 20_000],
  ])('where clampedOpeningPlacement puts it on a wall to %o is applied', (end, position, width) => {
    const placement = clampedOpeningPlacement(position, width, Math.hypot(end.x, end.y))
    const added = door('door-added', placement.position, placement.width)

    expect(statusOf(planWith([], end), placeOpening(FLOOR, added))).toBe('applied')
  })
})

describe('moving an opening', () => {
  it.each([
    ['past the end of its wall', WALL_LENGTH_MM - 200],
    ['before the start of its wall', 200],
  ])('%s is refused and keeps the project', (_where, position) => {
    expectRefused(planWith([door('door-1', 4000)]), moveOpening(FLOOR, 'door-1', position))
  })

  it('until it is flush with the end of its wall is applied', () => {
    const project = planWith([door('door-1', 4000)])

    const status = statusOf(project, moveOpening(FLOOR, 'door-1', WALL_LENGTH_MM - HALF_DOOR_MM))

    expect(status).toBe('applied')
  })
})

describe('resizing an opening', () => {
  it.each([
    ['by its width past the end', 7500, resized('door-1', { width: 1200 })],
    ['by its width past the start', 500, resized('door-1', { width: 1200 })],
    ['by one edge past the start', 500, resizeOpeningEdge(FLOOR, 'door-1', 1050, 425)],
    ['by one edge past the end', 7500, resizeOpeningEdge(FLOOR, 'door-1', 1050, 7575)],
  ])('%s is refused and keeps the project', (_how, position, command) => {
    expectRefused(planWith([door('door-1', position)]), command)
  })

  it('by its width until it is flush with the end is applied', () => {
    const project = planWith([door('door-1', 7500)])

    expect(statusOf(project, resized('door-1', { width: 1000 }))).toBe('applied')
  })
})

/** A door that reaches past the end of its wall, as an imported plan may hold one. */
function planWithDoorPastTheEnd(): Project {
  return planWith([door('door-1', WALL_LENGTH_MM - 200)])
}

describe('an opening stored past the end of its wall', () => {
  it.each([
    ['can swing from the other side', flipOpening(FLOOR, 'door-1', 'hinge')],
    ['can change its height alone', resized('door-1', { height: 1900 })],
    ['can move back onto its wall', moveOpening(FLOOR, 'door-1', 7000)],
  ])('%s', (_edit, command) => {
    expect(statusOf(planWithDoorPastTheEnd(), command)).toBe('applied')
  })

  it('cannot move to another place past the end', () => {
    expectRefused(planWithDoorPastTheEnd(), moveOpening(FLOOR, 'door-1', WALL_LENGTH_MM - 300))
  })
})

function expectTooNarrow(project: Project, command: ProjectCommand): void {
  const before = structuredClone(project)
  const dispatcher = projectDispatcher(project)

  const rejection = rejectionOfOutcome(dispatcher.dispatch(command))

  expect(rejection.rule).toBe('opening/minimum-width')
  expect(rejection.message).toMatch(/wide|width|narrow/i)
  expect(project).toEqual(before)
  expect(dispatcher.history()).toEqual([])
}

describe('the narrowest opening', () => {
  it.each([0, MIN_OPENING_WIDTH_MM - 1, -900])('is not one %s wide when placed', (width) => {
    expectTooNarrow(planWith(), placeOpening(FLOOR, door('door-added', 4000, width)))
  })

  it.each([
    ['by its width', resized('door-1', { width: MIN_OPENING_WIDTH_MM - 1 })],
    ['by one edge', resizeOpeningEdge(FLOOR, 'door-1', MIN_OPENING_WIDTH_MM - 1, 4000)],
  ])('is not passed by a resize %s', (_how, command) => {
    expectTooNarrow(planWith([door('door-1', 4000)]), command)
  })

  it.each([
    ['placed', placeOpening(FLOOR, door('door-added', 2000, MIN_OPENING_WIDTH_MM))],
    ['resized to by width', resized('door-1', { width: MIN_OPENING_WIDTH_MM })],
    ['resized to by one edge', resizeOpeningEdge(FLOOR, 'door-1', MIN_OPENING_WIDTH_MM, 4000)],
  ])('can be %s', (_how, command) => {
    expect(statusOf(planWith([door('door-1', 4000)]), command)).toBe('applied')
  })

  it('does not stop an opening stored narrower from moving', () => {
    const project = planWith([door('door-1', 4000, MIN_OPENING_WIDTH_MM - 10)])

    expect(statusOf(project, moveOpening(FLOOR, 'door-1', 3000))).toBe('applied')
  })
})

describe('an opening whose place on the wall is not a number', () => {
  it.each([
    ['placed at no number', placeOpening(FLOOR, door('door-added', Number.NaN))],
    ['placed at an endless distance', placeOpening(FLOOR, door('door-added', Infinity))],
    ['placed with an endless width', placeOpening(FLOOR, door('door-added', 2000, Infinity))],
    ['moved to no number', moveOpening(FLOOR, 'door-1', Number.NaN)],
    ['resized to no position', resizeOpeningEdge(FLOOR, 'door-1', 1000, Number.NaN)],
  ])('is refused as no number when it is %s', (_how, command) => {
    const project = planWith([door('door-1', 4000)])
    const before = structuredClone(project)

    const rejection = rejectionOfOutcome(projectDispatcher(project).dispatch(command))

    expect(rejection.rule).toBe('opening/within-wall')
    expect(rejection.message).toBe('The position and the width of an opening must be numbers')
    expect(project).toEqual(before)
  })
})

/** The plan of one wall with a door on it, in the unit system given. */
function planIn(units: UnitSystem, end: Point, openings: Opening[] = []): Project {
  const project = planWith(openings, end)
  return { ...project, meta: { ...project.meta, units } }
}

function narrowRefusal(project: Project, command: ProjectCommand): string {
  const rejection = rejectionOfOutcome(projectDispatcher(project).dispatch(command))
  expect(rejection.rule).toBe('opening/minimum-width')
  return rejection.message
}

describe('the sentence of the narrowest width rule', () => {
  it.each<UnitSystem>(['metric', 'imperial'])(
    'speaks of the wall when the wall is shorter than any opening, in a %s project',
    (units) => {
      const stub = planIn(units, { x: 24, y: 32 })

      const sentence = narrowRefusal(stub, placeOpening(FLOOR, door('door-added', 20, 40)))

      expect(sentence).toBe('This wall is too short for an opening')
    },
  )

  it.each<[UnitSystem, string]>([
    ['metric', 'An opening must be at least 50 mm wide'],
    ['imperial', 'An opening must be at least 2" wide'],
  ])('gives the narrowest width in the unit of a %s project on a longer wall', (units, asked) => {
    const plan = planIn(units, WALL_END, [door('door-1', 4000)])
    const narrow = MIN_OPENING_WIDTH_MM - 1

    expect(narrowRefusal(plan, resized('door-1', { width: narrow }))).toBe(asked)
    expect(narrowRefusal(plan, placeOpening(FLOOR, door('added', 2000, narrow)))).toBe(asked)
  })
})
