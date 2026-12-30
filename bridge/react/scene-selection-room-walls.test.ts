import { describe, expect, it } from 'vitest'

import {
  assignSurfacePaint,
  colorFromHex,
  createWall,
  deriveSceneGraph,
  exteriorRegionRef,
  facetWallId,
  roomSurfaceRef,
  setRoomPurpose,
  solidTreatment,
  surfaceKey,
  type Point,
  type Project,
  type SurfaceRef,
} from '../../core'
import {
  houseFloor,
  houseProject,
  houseWall,
  southBay,
} from '../../core/bay/bay-house-test-support'
import {
  LEFT_POINT,
  PARTITION_WALL_ID,
  RIGHT_POINT,
  roomNodeAt,
  twoRoomProject,
} from '../../core/commands/testing/room-finish-fixtures'
import { PARLOR_RECORD_ID, UPPER_FLOOR_ID } from '../../core/commands/testing/room-record-fixtures'
import { clicksOn, hit, side } from './room-walls-click-test-support'

const SOUTH_IN_LEFT = hit('g-south', { x: 1000, y: 100 })
const SOUTH_IN_RIGHT = hit('g-south', { x: 3000, y: 100 })
// The north wall runs from x 4000 back to 0.
const NORTH_IN_LEFT = hit('g-north', { x: 1000, y: 2900 })

const walls = (project: Project, at: Point, floorId?: string): SurfaceRef =>
  roomSurfaceRef('room-walls', roomNodeAt(project, at, floorId))

const LEFT_WALLS = walls(twoRoomProject(), LEFT_POINT)
const RIGHT_WALLS = walls(twoRoomProject(), RIGHT_POINT)

const PAINT = solidTreatment(colorFromHex('#8a3b2e'), 'satin')

describe('a first click on a wall in a room', () => {
  it.each([
    { room: 'left', clicked: SOUTH_IN_LEFT, target: LEFT_WALLS },
    { room: 'right', clicked: SOUTH_IN_RIGHT, target: RIGHT_WALLS },
  ])('selects the wall and targets the walls of the $room room', ({ clicked, target }) => {
    const house = clicksOn()

    expect(house.click(clicked)).toEqual(target)
    expect(house.selection.getSelectedIds()).toEqual(new Set(['wall:g-south']))
  })

  it('targets the walls of a room on the story of the wall', () => {
    const project = twoRoomProject(UPPER_FLOOR_ID)

    const target = clicksOn(project).click(hit('u-south', { x: 3000, y: 100 }))

    expect(target).toEqual(walls(project, RIGHT_POINT, UPPER_FLOOR_ID))
  })

  it('asks for a sample of the whole side that was hit', () => {
    const house = clicksOn()

    expect(house.click(SOUTH_IN_LEFT)).toEqual(LEFT_WALLS)
    expect(house.perceivedColor.getRequest()).toEqual({
      surface: SOUTH_IN_LEFT.surface,
      ndc: { x: 0, y: 0 },
    })
  })
})

describe('a color picked after a first click on a wall in a room', () => {
  it('goes to one entry for the walls of the room and its record, in one undo step', () => {
    const house = clicksOn()
    const target = house.click(SOUTH_IN_LEFT)!

    house.session.dispatch(assignSurfacePaint(target, colorFromHex('#8a3b2e')))

    const painted = house.session.getProject()
    const ofTheRoom = surfaceKey(walls(painted, LEFT_POINT))
    expect(Object.keys(painted.paint ?? {})).toEqual([ofTheRoom])
    expect(ofTheRoom).toMatch(/^room-walls:/)
    expect(painted.roomRecords).toHaveLength(1)
    house.session.undo()
    expect(house.session.getProject().paint ?? {}).toEqual({})
    expect(house.session.getProject().roomRecords ?? []).toEqual([])
    expect(house.session.canUndo()).toBe(false)
  })
})

describe('a click on a wall that is already the one selection', () => {
  it('gives the whole side on a second click in the same room, and keeps it', () => {
    const house = clicksOn()
    const first = house.click(SOUTH_IN_LEFT)

    const second = house.click(SOUTH_IN_LEFT)
    const third = house.click(SOUTH_IN_LEFT)

    expect([first, second, third]).toEqual([LEFT_WALLS, side('g-south'), side('g-south')])
  })

  it('targets the walls of the other room when the click is there', () => {
    const house = clicksOn()
    house.click(SOUTH_IN_LEFT)

    expect(house.click(SOUTH_IN_RIGHT)).toEqual(RIGHT_WALLS)
  })

  it('leaves another wall of the same room to start on the walls of the room', () => {
    const house = clicksOn()
    house.click(SOUTH_IN_LEFT)
    house.click(SOUTH_IN_LEFT)

    expect(house.click(NORTH_IN_LEFT)).toEqual(LEFT_WALLS)
  })

  it('does not narrow the target when other walls are selected with it', () => {
    const house = clicksOn()
    house.click(SOUTH_IN_LEFT)
    house.selection.setSelection([
      { kind: 'wall', id: 'g-south' },
      { kind: 'wall', id: 'g-west' },
    ])

    expect(house.click(SOUTH_IN_LEFT)).toEqual(LEFT_WALLS)
  })
})

describe('a click in a room on the selected wall while another surface is the target', () => {
  const inLeftOfPartition = hit(PARTITION_WALL_ID, { x: 1950, y: 1500 })

  it.each([
    {
      target: 'the outside of the story',
      clicked: SOUTH_IN_LEFT,
      active: { kind: 'story-exterior', floorId: 'g' } as const,
    },
    {
      target: 'the other side of the partition',
      clicked: inLeftOfPartition,
      active: side(PARTITION_WALL_ID, 'right'),
    },
    { target: 'nothing', clicked: SOUTH_IN_LEFT, active: null },
  ])('targets the walls of the room when the target is $target', ({ clicked, active }) => {
    const house = clicksOn()
    house.selection.select({ kind: 'wall', id: clicked.wallId })
    if (active !== null) house.surfaceSelection.select(active)

    expect(house.click(clicked)).toEqual(LEFT_WALLS)
  })
})

function withStubWall(): Project {
  const project = twoRoomProject()
  const stub = createWall({ x: 500, y: 1000 }, { x: 500, y: 2000 }, { id: 'g-stub' })
  const floors = project.floors.map((floor) =>
    floor.id === 'g' ? { ...floor, walls: [...floor.walls, stub] } : floor,
  )
  return { ...project, floors }
}

describe('a click on a wall that stands free in a room, or above the head of a bay', () => {
  it.each(['left', 'right'] as const)('targets the walls of the room from its %s side', (of) => {
    const project = withStubWall()
    const x = of === 'left' ? 450 : 550

    const target = clicksOn(project).click(hit('g-stub', { x, y: 1500 }, side('g-stub', of)))

    expect(target).toEqual(walls(project, LEFT_POINT))
  })

  it('targets the walls of the room behind the band over a bay', () => {
    const project = houseProject(houseFloor([southBay()]))
    const room = deriveSceneGraph(project).rooms[0]!

    const target = clicksOn(project).click(
      hit('south', { x: 4000, y: -100 }, side('south', 'right')),
    )

    expect(target).toEqual(roomSurfaceRef('room-walls', room))
  })
})

describe('a click on the inner side of a facet of a bay', () => {
  it('keeps the whole side of the facet, for the bay does not own the walls of the room', () => {
    const front = facetWallId('bay-1', 1)
    const clicked = {
      ...hit(front, { x: 4000, y: -525 }),
      element: { kind: 'bay', id: 'bay-1' } as const,
    }

    const house = clicksOn(houseProject(houseFloor([southBay()])))

    expect(house.click(clicked)).toEqual(side(front))
  })
})

// An L-shaped room, counterclockwise. Its inner corner, at (4000, 3000), juts into it.
const L_CORNERS: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 8000, y: 0 },
  { x: 8000, y: 3000 },
  { x: 4000, y: 3000 },
  { x: 4000, y: 6000 },
  { x: 0, y: 6000 },
]
const L_WALL_IDS = ['south', 'east', 'step', 'rise', 'north', 'west']

// At this angle the computed length of the step wall and the end of its stretch differ by rounding.
const SLANT_DEGREES = 73

function turned({ x, y }: Point, degrees: number): Point {
  const angle = (degrees * Math.PI) / 180
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  return { x: x * cos - y * sin, y: x * sin + y * cos }
}

function cornerHouse(degrees: number): Project {
  const corner = (index: number) => turned(L_CORNERS[index % L_CORNERS.length]!, degrees)
  const walls = L_WALL_IDS.map((id, index) => houseWall(id, corner(index), corner(index + 1)))
  return houseProject(houseFloor([], { walls }))
}

describe('a first click close to a corner that juts into the room', () => {
  const pastTheStep = { wallId: 'step', at: { x: 3950, y: 2925 } }
  const beforeTheRise = { wallId: 'rise', at: { x: 3925, y: 2950 } }

  it.each([
    { ...pastTheStep, place: 'past its end', degrees: 0 },
    { ...beforeTheRise, place: 'before its start', degrees: 0 },
    { ...pastTheStep, place: 'past its end on a slant', degrees: SLANT_DEGREES },
    { ...beforeTheRise, place: 'before its start on a slant', degrees: SLANT_DEGREES },
  ])('targets the walls of the room on the $wallId wall $place', ({ wallId, at, degrees }) => {
    const project = cornerHouse(degrees)
    const room = deriveSceneGraph(project).rooms[0]!

    const target = clicksOn(project).click(hit(wallId, turned(at, degrees)))

    expect(target).toEqual(roomSurfaceRef('room-walls', room))
  })
})

function withCourtyardOnTheLeft() {
  const house = clicksOn()
  const roomId = roomNodeAt(twoRoomProject(), LEFT_POINT).id
  house.session.dispatch(setRoomPurpose({ roomId, recordId: PARLOR_RECORD_ID }, 'courtyard'))
  return house
}

describe('a click on a wall that keeps its whole side', () => {
  it('gives the whole side that has an entry of its own at the first click', () => {
    const project = twoRoomProject()
    const paint = { [surfaceKey(side('g-south'))]: PAINT }

    expect(clicksOn({ ...project, paint }).click(SOUTH_IN_LEFT)).toEqual(side('g-south'))
  })

  it('gives the whole side on a wall of a courtyard', () => {
    expect(withCourtyardOnTheLeft().click(SOUTH_IN_LEFT)).toEqual(side('g-south'))
  })

  it.each([
    { where: 'the outside of the house', click: clicksOn, wallId: 'g-south', y: -100 },
    { where: 'a courtyard', click: withCourtyardOnTheLeft, wallId: 'g-south', y: 100 },
  ])('targets the bare story for an outdoor face toward $where', ({ click, wallId, y }) => {
    const of = y < 0 ? 'right' : 'left'
    const clicked = hit(wallId, { x: 1000, y }, exteriorRegionRef(wallId, of))

    expect(click().click(clicked)).toEqual({ kind: 'story-exterior', floorId: 'g' })
  })

  it('passes the whole side through when no scene is read', () => {
    const house = clicksOn(twoRoomProject(), { read: false })

    expect(house.click(SOUTH_IN_LEFT)).toEqual(side('g-south'))
  })

  it('passes the whole side through with no point of the hit', () => {
    expect(clicksOn().click({ ...SOUTH_IN_LEFT, point: null })).toEqual(side('g-south'))
  })
})
