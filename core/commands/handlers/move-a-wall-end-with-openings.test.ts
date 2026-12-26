import { describe, expect, it } from 'vitest'
import { expandBays } from '../../bay/bay-expansion'
import { sampleBay } from '../../bay/bay-test-support'
import type { Bay } from '../../model/bay'
import { createEmptyProject, createFloor, createOpening, createWall } from '../../model/factories'
import type { Floor, Opening, Point, Project, WallEnd } from '../../model/types'
import { deriveOpeningGeometry } from '../../topology/openings'
import { projectDispatcher } from '../testing/sample-results'
import { moveWallEndpoint } from './wall-commands'

const FLOOR = 'ground'
const WALL = 'host'
const WEST: Point = { x: 0, y: 0 }
const EAST: Point = { x: 6000, y: 0 }

function doorAndWindowOn(wallId: string, prefix = ''): Opening[] {
  const door = { id: `${prefix}door`, type: 'single-swing-door', position: 3000, width: 813 }
  const window = { id: `${prefix}window`, type: 'double-hung-window', position: 4800, width: 900 }
  return [door, window].map((options) => createOpening({ ...options, hostWallId: wallId }))
}

interface HostContents {
  start?: Point
  end?: Point
  openings?: Opening[]
  bays?: Bay[]
}

/** A house with one wall, 6000 long, which carries a door at 3000 and a window at 4800. */
function house({
  start = WEST,
  end = EAST,
  openings = doorAndWindowOn(WALL),
  bays,
}: HostContents = {}): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const walls = [createWall(start, end, { id: WALL })]
  const floor = createFloor('Ground', { id: FLOOR, walls })
  project.floors = [{ ...floor, openings, ...(bays && { bays }) }]
  return project
}

function ground(project: Project): Floor {
  return project.floors[0]!
}

function move(end: WallEnd, to: Point) {
  return moveWallEndpoint(FLOOR, WALL, end, to)
}

function moved(project: Project, end: WallEnd, to: Point): Project {
  projectDispatcher(project).dispatch(move(end, to))
  return project
}

function positions(project: Project): number[] {
  return ground(project).openings.map(({ position }) => position)
}

function planCenters(project: Project): Point[] {
  const { walls, openings } = ground(project)
  return openings.map((opening) => deriveOpeningGeometry(opening, walls[0]!).center)
}

function near(...values: number[]): number[] {
  return values.map((value) => expect.closeTo(value) as number)
}

function nearPoint(x: number, y: number): Point {
  return { x: expect.closeTo(x) as number, y: expect.closeTo(y) as number }
}

describe('moving the start of a wall that has doors and windows', () => {
  it.each([
    ['outward', -1000, near(4000, 5800)],
    ['inward', 1000, near(2000, 3800)],
  ])('leaves them in place when the start moves %s in line', (_, x, expected) => {
    const project = moved(house(), 'start', { x, y: 0 })

    expect(positions(project)).toEqual(expected)
    expect(planCenters(project)).toEqual([nearPoint(3000, 0), nearPoint(4800, 0)])
  })

  it('keeps their distances to the fixed end when the wall turns', () => {
    const project = moved(house(), 'start', { x: 0, y: -4500 })

    expect(positions(project)).toEqual(near(4500, 6300))
  })

  it('keeps their places through a start dragged past the door and back', () => {
    const project = house()
    const dispatcher = projectDispatcher(project)

    dispatcher.dispatch(move('start', { x: 4000, y: 0 }))
    expect(positions(project)).toEqual(near(-1000, 800))

    dispatcher.dispatch(move('start', WEST))
    expect(positions(project)).toEqual(near(3000, 4800))
  })

  it('adds no list of bays to a floor that has none', () => {
    const project = moved(house(), 'start', { x: -1000, y: 0 })

    expect('bays' in ground(project)).toBe(false)
  })
})

describe('moving an end of a wall drawn from east to west', () => {
  it.each<{ side: string; end: WallEnd; x: number; expected: number[] }>([
    { side: 'west', end: 'end', x: -1000, expected: near(3000, 4800) },
    { side: 'east', end: 'start', x: 7000, expected: near(4000, 5800) },
  ])('leaves doors and windows in place at the $side end', ({ end, x, expected }) => {
    const project = moved(house({ start: EAST, end: WEST }), end, { x, y: 0 })

    expect(positions(project)).toEqual(expected)
    expect(planCenters(project)).toEqual([nearPoint(3000, 0), nearPoint(1200, 0)])
  })
})

describe('moving the end of a wall that has doors and windows', () => {
  it('leaves each opening and bay the same object', () => {
    const project = house({ bays: [sampleBay({ hostWallId: WALL, position: 1200 })] })
    const before = [...ground(project).openings, ...ground(project).bays!]

    moved(project, 'end', { x: 7000, y: 0 })

    const after = [...ground(project).openings, ...ground(project).bays!]
    expect(after).toHaveLength(before.length)
    after.forEach((element, index) => expect(element).toBe(before[index]))
    expect(positions(project)).toEqual([3000, 4800])
  })
})

function facetLines(project: Project) {
  return expandBays(ground(project)).walls.map(({ start, end }) => ({ start, end }))
}

describe('moving the start of a wall that has a bay', () => {
  it('leaves the bay in place', () => {
    const bay = sampleBay({ hostWallId: WALL, position: 3000 })
    const project = house({ openings: [], bays: [bay] })
    const before = facetLines(project)

    moved(project, 'start', { x: -1000, y: 0 })

    expect(ground(project).bays![0]!.position).toBeCloseTo(4000)
    expect(before).toHaveLength(3)
    expect(facetLines(project)).toEqual(
      before.map(({ start, end }) => ({
        start: nearPoint(start.x, start.y),
        end: nearPoint(end.x, end.y),
      })),
    )
  })
})

/** A second wall on the ground floor, and an upper floor whose wall has the id of the moved one. */
function houseWithOtherWalls(): Project {
  const project = house()
  const floor = ground(project)
  const otherWall = createWall({ x: 0, y: 5000 }, { x: 6000, y: 5000 }, { id: 'other' })
  const otherBay = sampleBay({ id: 'other-bay', hostWallId: 'other', position: 1500 })
  const upperBay = sampleBay({ id: 'upper-bay', hostWallId: WALL, position: 1200 })
  const upper = createFloor('Upper', { id: 'upper', walls: [createWall(WEST, EAST, { id: WALL })] })
  project.floors = [
    {
      ...floor,
      walls: [...floor.walls, otherWall],
      openings: [...floor.openings, ...doorAndWindowOn('other', 'other-')],
      bays: [otherBay],
    },
    { ...upper, openings: doorAndWindowOn(WALL, 'upper-'), bays: [upperBay] },
  ]
  return project
}

function bystanders(project: Project) {
  const [floor, upper] = project.floors
  return [
    floor!.walls[1],
    ...floor!.openings.filter(({ hostWallId }) => hostWallId !== WALL),
    ...floor!.bays!,
    ...upper!.walls,
    ...upper!.openings,
    ...upper!.bays!,
  ]
}

describe('moving the start of one wall among several', () => {
  it('leaves the openings and bays of other walls and floors the same objects', () => {
    const project = houseWithOtherWalls()
    const before = bystanders(project)

    moved(project, 'start', { x: -1000, y: 0 })

    const after = bystanders(project)
    expect(after).toHaveLength(before.length)
    after.forEach((element, index) => expect(element).toBe(before[index]))
  })
})

describe('the undo step of a start move on a wall with openings', () => {
  it('undoes and redoes the wall and the positions in one step', () => {
    const project = house()
    const dispatcher = projectDispatcher(project)
    dispatcher.dispatch(move('start', { x: -1000, y: 0 }))
    expect(dispatcher.history()).toHaveLength(1)

    dispatcher.undo()
    expect(ground(project).walls[0]!.start).toEqual(WEST)
    expect(positions(project)).toEqual([3000, 4800])

    dispatcher.redo()
    expect(ground(project).walls[0]!.start).toEqual({ x: -1000, y: 0 })
    expect(positions(project)).toEqual(near(4000, 5800))
  })
})

/** A drag of the start as one transaction, which replaces its command at each pointer step. */
function draggedStart(project: Project, steps: readonly number[]) {
  const transaction = projectDispatcher(project).begin('Move the start of the wall')
  for (const x of steps) transaction.replace([move('start', { x, y: 0 })])
  return transaction.commit()
}

describe('a drag of the start of a wall with openings', () => {
  it('ends in the same state as one command', () => {
    const dragged = house()

    draggedStart(dragged, [-300, -700, -1000])

    expect(positions(dragged)).toEqual(near(4000, 5800))
    expect(dragged.floors).toEqual(moved(house(), 'start', { x: -1000, y: 0 }).floors)
  })

  it('is unchanged when the start is dragged out and back', () => {
    const project = house()

    const outcome = draggedStart(project, [-1000, 0])

    expect(outcome).toEqual({ status: 'unchanged' })
    expect(positions(project)).toEqual([3000, 4800])
  })
})
