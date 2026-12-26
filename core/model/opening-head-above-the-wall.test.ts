import { describe, expect, it } from 'vitest'
import { resizeOpening } from '../commands/handlers/opening-commands'
import { setFloorCeilingHeight } from '../commands/handlers/project-commands'
import { projectDispatcher } from '../commands/testing/sample-results'
import { LENGTH_TOLERANCE_MM, openingHeadIsAboveWall } from '../index'
import { createEmptyProject, createFloor, createOpening, createWall } from './factories'
import { ruleBreaksOf } from './rule-breaks-of'
import type { Opening, Project } from './types'

const FLOOR = 'ground'
const WALL = 'host'
const DOOR_HEAD_MM = 2032
const LOW_WALL_MM = 2000
const USUAL_WALL_MM = 2438

const door = () =>
  createOpening({
    id: 'door',
    type: 'single-swing-door',
    hostWallId: WALL,
    position: 2000,
    width: 813,
    height: DOOR_HEAD_MM,
    sillHeight: 0,
  })

/** A window whose sill and height are each below the usual wall top, but not their sum. */
const highWindow = () => ({ ...door(), type: 'double-hung-window', height: 1500, sillHeight: 1200 })

/** An invented house with one wall of the given height that hosts one opening. */
function house(wallHeightMm: number, opening: Opening = door()): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, { x: 6000, y: 0 }, { id: WALL })
  const floor = createFloor('Ground', {
    id: FLOOR,
    walls: [wall],
    defaultCeilingHeight: wallHeightMm,
  })
  project.floors = [{ ...floor, openings: [opening] }]
  return project
}

const HEAD_BREAK = {
  rule: 'opening/head-below-wall-top',
  message: 'The head of the opening is above the top of the wall',
  elements: [{ kind: 'opening', id: 'door' }],
}

describe('whether the head of an opening is above the wall', () => {
  it.each([
    { what: 'a head at the wall top', opening: door(), wall: DOOR_HEAD_MM, above: false },
    {
      what: 'a head above it by less than the length tolerance',
      opening: door(),
      wall: DOOR_HEAD_MM - LENGTH_TOLERANCE_MM / 2,
      above: false,
    },
    {
      what: 'a head above it by twice the length tolerance',
      opening: door(),
      wall: DOOR_HEAD_MM - 2 * LENGTH_TOLERANCE_MM,
      above: true,
    },
    { what: 'a head 1 mm above it', opening: door(), wall: DOOR_HEAD_MM - 1, above: true },
    {
      what: 'a sill and a height that pass it together',
      opening: highWindow(),
      wall: USUAL_WALL_MM,
      above: true,
    },
  ])('is $above for $what', ({ opening, wall, above }) => {
    expect(openingHeadIsAboveWall(opening, wall)).toBe(above)
  })
})

describe('the project check for an opening whose head is above the wall', () => {
  it.each([
    { what: 'a door on a wall lower than it', opening: door(), wall: LOW_WALL_MM },
    { what: 'a head 1 mm above the wall top', opening: door(), wall: DOOR_HEAD_MM - 1 },
    {
      what: 'a window whose sill and height pass the top together',
      opening: highWindow(),
      wall: USUAL_WALL_MM,
    },
  ])('reports $what', ({ opening, wall }) => {
    expect(ruleBreaksOf(house(wall, opening))).toEqual([HEAD_BREAK])
  })

  it('finds nothing when the head is exactly at the wall top', () => {
    expect(ruleBreaksOf(house(DOOR_HEAD_MM))).toEqual([])
  })
})

describe('a command that puts the head of a door above its wall', () => {
  it.each([
    {
      what: 'a ceiling lowered under the head',
      command: setFloorCeilingHeight(FLOOR, LOW_WALL_MM),
    },
    {
      what: 'a height above the wall',
      command: resizeOpening(FLOOR, 'door', { width: 813, height: 2600, sillHeight: 0 }),
    },
  ])('is applied for $what, and the project check then reports the door', ({ command }) => {
    const project = house(USUAL_WALL_MM)

    const outcome = projectDispatcher(project).dispatch(command)

    expect(outcome.status).toBe('applied')
    expect(ruleBreaksOf(project)).toEqual([HEAD_BREAK])
  })
})
