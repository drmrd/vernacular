import { describe, expect, it } from 'vitest'
import { createEmptyProject, createFloor, createWall } from '../../model/factories'
import type { Point, Project, Wall } from '../../model/types'
import type { ProjectCommand } from '../project-command-map'
import { rejectionOfOutcome } from '../testing/outcome-of'
import { projectDispatcher } from '../testing/sample-results'
import { addWall, moveWallEndpoint, setWallThickness } from './wall-commands'

const FLOOR = 'ground'
const WALL = 'south'
const ORIGIN: Point = { x: 0, y: 0 }
const FAR_END: Point = { x: 4000, y: 0 }
// The junction tolerance is a thousandth of a millimeter.
const WITHIN_TOLERANCE_MM = 0.0005
const PAST_TOLERANCE_MM = 0.002
const WITHIN_TOLERANCE: Point = { x: WITHIN_TOLERANCE_MM, y: 0 }
const PAST_TOLERANCE: Point = { x: PAST_TOLERANCE_MM, y: 0 }
// A new wall starts here, clear of the wall that the plan holds.
const CLEAR: Point = { x: 0, y: 2000 }

/** An invented plan of one wall. */
function planWith(wall: Wall = createWall(ORIGIN, FAR_END, { id: WALL })): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: FLOOR, walls: [wall] })]
  return project
}

function expectRefused(project: Project, command: ProjectCommand): void {
  const before = structuredClone(project)
  const dispatcher = projectDispatcher(project)

  const rejection = rejectionOfOutcome(dispatcher.dispatch(command))

  expect(rejection.rule).toBe('wall/minimum-length')
  expect(rejection.message).toMatch(/wall/i)
  expect(project).toEqual(before)
  expect(dispatcher.history()).toEqual([])
}

function statusOf(project: Project, command: ProjectCommand): string {
  return projectDispatcher(project).dispatch(command).status
}

describe('adding a wall', () => {
  it.each([
    ['whose ends are one point', 0],
    ['no longer than the junction tolerance', WITHIN_TOLERANCE_MM],
  ])('%s is refused and keeps the project', (_which, length) => {
    expectRefused(planWith(), addWall(FLOOR, CLEAR, { x: length, y: CLEAR.y }))
  })

  it('longer than the junction tolerance is applied', () => {
    const command = addWall(FLOOR, CLEAR, { x: PAST_TOLERANCE_MM, y: CLEAR.y })

    expect(statusOf(planWith(), command)).toBe('applied')
  })
})

describe('moving a wall end', () => {
  it.each([
    ['onto the other end', ORIGIN],
    ['to within the junction tolerance of the other end', WITHIN_TOLERANCE],
  ])('%s is refused and keeps the project', (_where, to) => {
    expectRefused(planWith(), moveWallEndpoint(FLOOR, WALL, 'end', to))
  })

  it('close to the other end, past the tolerance, is applied', () => {
    const command = moveWallEndpoint(FLOOR, WALL, 'end', PAST_TOLERANCE)

    expect(statusOf(planWith(), command)).toBe('applied')
  })
})

describe('a wall stored with no length', () => {
  const stored = () => planWith(createWall(ORIGIN, ORIGIN, { id: WALL }))

  it.each([
    ['can be given a length', moveWallEndpoint(FLOOR, WALL, 'end', FAR_END)],
    ['can change its thickness', setWallThickness(FLOOR, WALL, 120)],
  ])('%s', (_edit, command) => {
    expect(statusOf(stored(), command)).toBe('applied')
  })
})
