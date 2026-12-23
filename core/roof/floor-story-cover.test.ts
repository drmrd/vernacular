import { describe, expect, it } from 'vitest'
import { addRoofs } from '../commands/handlers/roof-commands'
import {
  GROUND_FLOOR_ID,
  projectWithRoofs,
  roofDispatcher,
} from '../commands/handlers/roof-commands-test-support'
import { boxRoof } from '../commands/testing/box-roof'
import { createWall } from '../model/factories'
import type { Roof } from '../model/roof'
import type { Floor, PeriodId, Point, Project } from '../model/types'
import { floorStoryCover } from './floor-story-cover'

const WALL_THICKNESS_MM = 200
const HALF_WALL_MM = WALL_THICKNESS_MM / 2
const EAST_MM = 8000
const NORTH_MM = 6000
const VICTORIAN_PITCH = 0.75
const VICTORIAN_OVERHANG_MM = 400
const INTERWAR_PITCH = 0.4
const INTERWAR_OVERHANG_MM = 600

const CENTER_LINE_CORNERS: Point[] = [
  { x: 0, y: 0 },
  { x: EAST_MM, y: 0 },
  { x: EAST_MM, y: NORTH_MM },
  { x: 0, y: NORTH_MM },
]

function wallsAround(corners: readonly Point[], closed: boolean) {
  const count = closed ? corners.length : corners.length - 1
  return Array.from({ length: count }, (_, index) =>
    createWall(corners[index]!, corners[(index + 1) % corners.length]!, {
      id: `wall-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
}

/** The invented story: four walls on the center lines of a rectangle 8000 by 6000 mm. */
function storyProject(
  changes: Partial<Floor> = {},
  corners: readonly Point[] = CENTER_LINE_CORNERS,
  closed = true,
): Project {
  const project = projectWithRoofs()
  project.floors = project.floors.map((floor) =>
    floor.id === GROUND_FLOOR_ID
      ? { ...floor, walls: wallsAround(corners, closed), ...changes }
      : floor,
  )
  return project
}

function roofsOf(project: Project, floorId = GROUND_FLOOR_ID): Roof[] {
  const cover = floorStoryCover(project, floorId)
  expect(cover).toHaveProperty('roofs')
  return 'roofs' in cover ? cover.roofs : []
}

function sortedCorners(roof: Roof): Point[] {
  return roof.outline
    .map((edge) => edge.start)
    .sort((a, b) => a.x - b.x || a.y - b.y)
    .map(({ x, y }) => ({ x, y }))
}

function shapeOf(roof: Roof) {
  return {
    corners: roof.outline.map((edge) => edge.start),
    pitch: roof.pitch,
    overhang: roof.overhang,
  }
}

function withPeriod(project: Project, period: PeriodId): Project {
  project.meta.period = period
  return project
}

const CUSTOM_EAST_MM = 5000
const CUSTOM_NORTH_MM = 4000

describe('covering a floor of a project', () => {
  it('gives one roof with the starting values of the period, on the outer faces of the walls', () => {
    const roofs = roofsOf(storyProject())

    expect(roofs).toHaveLength(1)
    expect(roofs[0]?.pitch).toBe(VICTORIAN_PITCH)
    expect(roofs[0]?.overhang).toBe(VICTORIAN_OVERHANG_MM)
    expect(sortedCorners(roofs[0]!)).toEqual([
      { x: -HALF_WALL_MM, y: -HALF_WALL_MM },
      { x: -HALF_WALL_MM, y: NORTH_MM + HALF_WALL_MM },
      { x: EAST_MM + HALF_WALL_MM, y: -HALF_WALL_MM },
      { x: EAST_MM + HALF_WALL_MM, y: NORTH_MM + HALF_WALL_MM },
    ])
  })

  it('takes the starting values from the project period when the floor has no override', () => {
    const roofs = roofsOf(withPeriod(storyProject(), 'interwar'))

    expect(roofs[0]?.pitch).toBe(INTERWAR_PITCH)
    expect(roofs[0]?.overhang).toBe(INTERWAR_OVERHANG_MM)
  })

  it('lets the period override of the floor win over the period of the project', () => {
    const roofs = roofsOf(storyProject({ periodOverride: 'interwar' }))

    expect(roofs[0]?.pitch).toBe(INTERWAR_PITCH)
    expect(roofs[0]?.overhang).toBe(INTERWAR_OVERHANG_MM)
  })

  it('refuses a floor whose roofs already stand where the cover would put them', () => {
    const project = storyProject({ roofs: roofsOf(storyProject()) })

    expect(floorStoryCover(project, GROUND_FLOOR_ID)).toEqual({ refusal: 'has-roofs' })
  })

  it('covers a floor whose roof has a footprint of its own', () => {
    const roofs = roofsOf(storyProject({ roofs: [boxRoof('existing')] }))

    expect(roofs).toHaveLength(1)
  })

  it('names the rooms when a floor with a roof has no rooms', () => {
    const project = storyProject({ roofs: [boxRoof('existing')] }, CENTER_LINE_CORNERS, false)

    expect(floorStoryCover(project, GROUND_FLOOR_ID)).toEqual({ refusal: 'no-rooms' })
  })

  it('covers a floor whose list of roofs is empty', () => {
    expect(roofsOf(storyProject({ roofs: [] }))).toHaveLength(1)
  })

  it('refuses a floor whose walls close no room, with no rooms', () => {
    const project = storyProject({}, CENTER_LINE_CORNERS, false)

    expect(floorStoryCover(project, GROUND_FLOOR_ID)).toEqual({ refusal: 'no-rooms' })
  })

  it('refuses a floor id that the project does not have, with no rooms', () => {
    expect(floorStoryCover(storyProject(), 'floor-missing')).toEqual({ refusal: 'no-rooms' })
  })

  it('gives roofs that one command adds and one undo removes', () => {
    const project = storyProject()
    const dispatcher = roofDispatcher(project)

    dispatcher.dispatch(addRoofs(GROUND_FLOOR_ID, roofsOf(project)))
    expect(project.floors[0]?.roofs).toHaveLength(1)

    expect(dispatcher.undo().status).toBe('applied')
    expect(project.floors[0]?.roofs ?? []).toEqual([])
    expect(dispatcher.canUndo()).toBe(false)
  })

  it('gives equal corners, pitch, and overhang when asked twice of the same project', () => {
    const project = storyProject()

    expect(roofsOf(project).map(shapeOf)).toEqual(roofsOf(project).map(shapeOf))
  })

  it("follows the custom outline of a room's record instead of the outline of its walls", () => {
    const customPolygon: Point[] = [
      { x: 0, y: 0 },
      { x: CUSTOM_EAST_MM, y: 0 },
      { x: CUSTOM_EAST_MM, y: CUSTOM_NORTH_MM },
      { x: 0, y: CUSTOM_NORTH_MM },
    ]
    const project = storyProject()
    project.roomRecords = [
      {
        id: 'room-record',
        floorId: GROUND_FLOOR_ID,
        boundary: wallsAround(CENTER_LINE_CORNERS, true).map((wall) => ({ wallId: wall.id })),
        customPolygon,
      },
    ]

    const roofs = roofsOf(project)

    expect(roofs).toHaveLength(1)
    expect(sortedCorners(roofs[0]!)).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: CUSTOM_NORTH_MM },
      { x: CUSTOM_EAST_MM, y: 0 },
      { x: CUSTOM_EAST_MM, y: CUSTOM_NORTH_MM },
    ])
  })
})
