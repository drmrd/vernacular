import { describe, expect, it } from 'vitest'
import { CommandRegistry } from '../commands/command-registry'
import { Dispatcher } from '../commands/dispatcher'
import type { ProjectCommandMap } from '../commands/project-command-map'
import {
  registerRoomCommands,
  roomTarget,
  setRoomPurpose,
} from '../commands/handlers/room-commands'
import { GROUND_FLOOR_ID, projectWithRoofs } from '../commands/handlers/roof-commands-test-support'
import { createWall } from '../model/factories'
import type { Roof } from '../model/roof'
import type { Point, Project, RoomRecord, Wall } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import { floorStoryCover } from './floor-story-cover'

const WALL_THICKNESS_MM = 200
const VICTORIAN_PITCH = 0.75
const VICTORIAN_OVERHANG_MM = 400

function wallsOf(prefix: string, corners: readonly Point[]): Wall[] {
  return corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length]!, {
      id: `${prefix}-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
}

function square(low: number, high: number): Point[] {
  return [
    { x: low, y: low },
    { x: high, y: low },
    { x: high, y: high },
    { x: low, y: high },
  ]
}

function spoke(id: string, from: Point, to: Point): Wall {
  return createWall(from, to, { id, thickness: WALL_THICKNESS_MM })
}

function projectOf(walls: Wall[], records: RoomRecord[]): Project {
  const project = projectWithRoofs()
  project.floors = project.floors.map((floor) =>
    floor.id === GROUND_FLOOR_ID ? { ...floor, walls } : floor,
  )
  project.roomRecords = records
  return project
}

function recordOf(wallIds: readonly string[], purpose: string): RoomRecord {
  return {
    id: 'court-record',
    floorId: GROUND_FLOOR_ID,
    boundary: wallIds.map((wallId) => ({ wallId })),
    purpose,
  }
}

const COURT_WALL_IDS = ['court-0', 'court-1', 'court-2', 'court-3']

function ringWithCourt(extraWalls: Wall[], records: RoomRecord[]): Project {
  return projectOf(
    [...wallsOf('outer', square(0, 12000)), ...wallsOf('court', square(4000, 8000)), ...extraWalls],
    records,
  )
}

function roofsOf(project: Project): Roof[] {
  const cover = floorStoryCover(project, GROUND_FLOOR_ID)
  expect(cover).toHaveProperty('roofs')
  return 'roofs' in cover ? cover.roofs : []
}

function sortedCorners(roof: Roof): Point[] {
  return roof.outline
    .map((edge) => edge.start)
    .sort((a, b) => a.x - b.x || a.y - b.y)
    .map(({ x, y }) => ({ x, y }))
}

function byCorner(a: Point, b: Point): number {
  return a.x - b.x || a.y - b.y
}

function byFirstThenLastCorner(a: Point[], b: Point[]): number {
  return byCorner(a[0]!, b[0]!) || byCorner(a[3]!, b[3]!)
}

function allCorners(roofs: readonly Roof[]): Point[][] {
  return roofs.map(sortedCorners).sort(byFirstThenLastCorner)
}

function barCorners(southWest: Point, northEast: Point): Point[] {
  return [
    southWest,
    { x: southWest.x, y: northEast.y },
    { x: northEast.x, y: southWest.y },
    northEast,
  ]
}

const FOUR_BARS = [
  barCorners({ x: -100, y: -100 }, { x: 4100, y: 12100 }),
  barCorners({ x: -100, y: -100 }, { x: 12100, y: 4100 }),
  barCorners({ x: -100, y: 7900 }, { x: 12100, y: 12100 }),
  barCorners({ x: 7900, y: -100 }, { x: 12100, y: 12100 }),
]

describe('covering a story with a room that is open to the sky', () => {
  it.each(['courtyard', 'light-well'])(
    'leaves a %s room open and covers the ring with one hip body for each bar',
    (purpose) => {
      const roofs = roofsOf(ringWithCourt([], [recordOf(COURT_WALL_IDS, purpose)]))

      expect(roofs).toHaveLength(4)
      expect(allCorners(roofs)).toEqual(FOUR_BARS)
      for (const roof of roofs) {
        expect(roof.pitch).toBe(VICTORIAN_PITCH)
        expect(roof.overhang).toBe(VICTORIAN_OVERHANG_MM)
      }
    },
  )

  it('leaves open a Courtyard room bounded by the walls of the rooms around it', () => {
    const spokes = [
      spoke('spoke-south', { x: 4000, y: 4000 }, { x: 4000, y: 0 }),
      spoke('spoke-north', { x: 8000, y: 8000 }, { x: 8000, y: 12000 }),
    ]
    const roofs = roofsOf(ringWithCourt(spokes, [recordOf(COURT_WALL_IDS, 'courtyard')]))

    expect(roofs).toHaveLength(4)
    expect(allCorners(roofs)).toEqual(FOUR_BARS)
  })

  it('leaves open a room that the room command set to Courtyard', () => {
    const project = ringWithCourt([], [])
    const floor = project.floors.find((candidate) => candidate.id === GROUND_FLOOR_ID)!
    const court = deriveFloorPlanGeometry(floor, { records: project.roomRecords }).rooms.find(
      (room) => room.faces.every((face) => face.wallId.startsWith('court-')),
    )!
    const registry = new CommandRegistry<Project, ProjectCommandMap>()
    registerRoomCommands(registry)

    new Dispatcher(project, registry).dispatch(setRoomPurpose(roomTarget(court), 'courtyard'))

    const roofs = roofsOf(project)
    expect(roofs).toHaveLength(4)
    expect(allCorners(roofs)).toEqual(FOUR_BARS)
  })

  it.each([
    ['a closet', [recordOf(COURT_WALL_IDS, 'closet')]],
    ['no record', []],
  ])('roofs over an inner room with %s with one hip body', (_name, records) => {
    const roofs = roofsOf(ringWithCourt([], records))

    expect(roofs).toHaveLength(1)
    expect(sortedCorners(roofs[0]!)).toEqual(
      barCorners({ x: -100, y: -100 }, { x: 12100, y: 12100 }),
    )
  })

  describe('with a Courtyard room on the edge of the story', () => {
    const HOUSE_CORNERS: Point[] = [
      { x: 0, y: 0 },
      { x: 8000, y: 0 },
      { x: 8000, y: 6000 },
      { x: 0, y: 6000 },
    ]

    function houseWithYard(yardWallThickness: number): Project {
      const yardWall = (id: string, from: Point, to: Point): Wall =>
        createWall(from, to, { id, thickness: yardWallThickness })
      const yardWalls = [
        yardWall('yard-west', { x: 0, y: 6000 }, { x: 0, y: 10000 }),
        yardWall('yard-north', { x: 0, y: 10000 }, { x: 8000, y: 10000 }),
        yardWall('yard-east', { x: 8000, y: 10000 }, { x: 8000, y: 6000 }),
      ]
      return projectOf(
        [...wallsOf('house', HOUSE_CORNERS), ...yardWalls],
        [recordOf(['yard-west', 'yard-north', 'yard-east', 'house-2'], 'courtyard')],
      )
    }

    it.each([WALL_THICKNESS_MM, 400])(
      'roofs the house with one hip body and leaves the yard and its %i mm garden walls bare',
      (yardWallThickness) => {
        const roofs = roofsOf(houseWithYard(yardWallThickness))

        expect(roofs).toHaveLength(1)
        expect(sortedCorners(roofs[0]!)).toEqual(
          barCorners({ x: -100, y: -100 }, { x: 8100, y: 6100 }),
        )
      },
    )
  })
})
