import { describe, expect, it } from 'vitest'
import { sampleBoxBay } from '../bay/bay-test-support'
import { CommandRegistry } from '../commands/command-registry'
import { Dispatcher } from '../commands/dispatcher'
import {
  registerRoomCommands,
  roomTarget,
  setRoomPurpose,
} from '../commands/handlers/room-commands'
import { GROUND_FLOOR_ID, projectWithRoofs } from '../commands/handlers/roof-commands-test-support'
import type { ProjectCommandMap } from '../commands/project-command-map'
import { createWall } from '../model/factories'
import type { Point, Project, Wall } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import { floorStoryCover } from './floor-story-cover'

const WALL_THICKNESS_MM = 200

function squareWalls(prefix: string, low: number, high: number): Wall[] {
  const corners: Point[] = [
    { x: low, y: low },
    { x: high, y: low },
    { x: high, y: high },
    { x: low, y: high },
  ]
  return corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length] as Point, {
      id: `${prefix}-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
}

/**
 * A ring of rooms from 0 to 12000 around a courtyard from 4000 to 8000, and a box bay 1800 wide on
 * the south wall of the courtyard, `court-0`. Walls turn left, so the negative side is outside
 * the courtyard: the bay stands from 5100 to 6900 and reaches from y = 4000 to y = 3550, into the
 * south bar of the ring, and the courtyard grows into it.
 */
function houseWithCourtyard(): Project {
  const project = projectWithRoofs()
  const bay = sampleBoxBay({ hostWallId: 'court-0', side: 'negative', position: 2000 })
  project.floors = project.floors.map((floor) =>
    floor.id === GROUND_FLOOR_ID
      ? {
          ...floor,
          walls: [...squareWalls('outer', 0, 12000), ...squareWalls('court', 4000, 8000)],
          bays: [bay],
        }
      : floor,
  )
  return project
}

/** The courtyard as the plan shows it, named with the room command, as a user would. */
function nameTheCourtyard(project: Project): void {
  const floor = project.floors.find(({ id }) => id === GROUND_FLOOR_ID)
  if (floor === undefined) throw new Error('expected the ground floor')
  const { rooms } = deriveFloorPlanGeometry(floor, { records: project.roomRecords })
  const courtyard = rooms.find(({ wallIds }) => wallIds.includes('court-0'))
  if (courtyard === undefined) throw new Error('expected the courtyard to be a room')
  const registry = new CommandRegistry<Project, ProjectCommandMap>()
  registerRoomCommands(registry)
  new Dispatcher(project, registry).dispatch(setRoomPurpose(roomTarget(courtyard), 'courtyard'))
}

function withAnchor(project: Project, anchor: Point): Project {
  const roomRecords = (project.roomRecords ?? []).map((record) => ({ ...record, anchor }))
  return { ...project, roomRecords }
}

function barsOver(project: Project): Point[][] | string {
  const cover = floorStoryCover(project, GROUND_FLOOR_ID)
  if ('refusal' in cover) return cover.refusal
  return cover.roofs
    .map((roof) => roof.outline.map(({ start }) => start))
    .map((corners) => [...corners].sort((a, b) => a.x - b.x || a.y - b.y))
    .sort((a, b) => (a[0]?.x ?? 0) - (b[0]?.x ?? 0) || (a[0]?.y ?? 0) - (b[0]?.y ?? 0))
}

const corners = (southWest: Point, northEast: Point): Point[] => [
  southWest,
  { x: southWest.x, y: northEast.y },
  { x: northEast.x, y: southWest.y },
  northEast,
]

// The outer faces of the ring are at -100 and 12100, the faces of the courtyard at 4100 and 7900.
// The west bar and the south bar share the south west corner, so sorted by x and then y the west
// bar comes first, then the south bar, then the north bar from x = -100 (y = 7900), then the east.
const FOUR_BARS = [
  corners({ x: -100, y: -100 }, { x: 4100, y: 12100 }),
  corners({ x: -100, y: -100 }, { x: 12100, y: 4100 }),
  corners({ x: -100, y: 7900 }, { x: 12100, y: 12100 }),
  corners({ x: 7900, y: -100 }, { x: 12100, y: 12100 }),
]

describe('covering a story with a courtyard that has a bay', () => {
  it('leaves the courtyard open and roofs the four bars of the ring around it', () => {
    const project = houseWithCourtyard()
    nameTheCourtyard(project)

    expect(barsOver(project)).toEqual(FOUR_BARS)
  })

  it('leaves it open when the anchor of its room record lies inside the bay', () => {
    const project = houseWithCourtyard()
    nameTheCourtyard(project)

    // The bay holds x from 5100 to 6900 and y from 3650 to 4000, inside its walls.
    expect(barsOver(withAnchor(project, { x: 6000, y: 3800 }))).toEqual(FOUR_BARS)
  })
})
