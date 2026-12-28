import { act, cleanup } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  assignSurfaceTreatment,
  colorFromHex,
  createOpening,
  drawnIndoorFaces,
  roomSurfaceRef,
  tiledImageTreatment,
  type Floor,
  type Point,
  type Project,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import {
  STOREY_MM,
  UPPER_FLOOR_ID,
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
} from '../../core/bay/bay-house-test-support'
import { roomNodeAt } from '../../core/commands/testing/room-finish-fixtures'
import { mountRoofTool } from '../elements/roof/roof-tool-test-support'
import {
  ACCENT_HEX,
  FINISHES,
  HALF_WALL_MM,
  MID,
  finishesAt,
  markedAt,
} from './cladding-on-the-plan-test-support'
import { strokesOf } from './face-strip-test-support'
import { lastDrawingOf, viewportOf } from './live-cladding-test-support'
import { recordThePaint } from './record-the-paint-test-support'
import { DEFAULT_PLAN_SCALE } from './viewport'

vi.mock('../../core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../core')>()
  return { ...actual, drawnIndoorFaces: vi.fn(actual.drawnIndoorFaces) }
})

beforeEach(() => {
  vi.mocked(drawnIndoorFaces).mockClear()
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

// The house is 8000 by 6000 mm, with a partition at x 4000.
const WEST_POINT: Point = { x: 2000, y: 3000 }
const EAST_POINT: Point = { x: 6000, y: 3000 }
const STORY_WALLS: SurfaceRef = { kind: 'story-walls', floorId: 'ground' }

function partitionedFloor(changes: Partial<Floor> = {}): Floor {
  const partition = houseWall('partition', { x: 4000, y: 0 }, { x: 4000, y: 6000 })
  return houseFloor([], { walls: [...houseWalls(), partition], ...changes })
}

/** The walls of the room at the point, as the room is named now. */
const wallsOfRoomAt = (project: Project, point: Point): SurfaceRef =>
  roomSurfaceRef('room-walls', roomNodeAt(project, point, 'ground'))

/** Places the same distance off the face of each stretch of wall toward a room. */
function besideEachStretch(off: number) {
  return {
    westSouth: { x: 2000, y: off },
    westNorth: { x: 2000, y: 6000 - off },
    westWest: { x: off, y: 3000 },
    westPartition: { x: 4000 - off, y: 3000 },
    eastSouth: { x: 6000, y: off },
    eastNorth: { x: 6000, y: 6000 - off },
    eastEast: { x: 8000 - off, y: 3000 },
    eastPartition: { x: 4000 + off, y: 3000 },
  }
}

const STRIPS = besideEachStretch(MID)
const STRIP_NAMES = Object.keys(STRIPS)
const WEST_STRETCHES = STRIP_NAMES.filter((name) => name.startsWith('west'))

// An active mark lies from 4.25 to 6.25 px off its face.
const MARK_OFF_MM = 5.25 / DEFAULT_PLAN_SCALE
const MARKS = besideEachStretch(HALF_WALL_MM + MARK_OFF_MM)

const OUTSIDE_MARKS = {
  outsideSouth: { x: 2000, y: -(HALF_WALL_MM + MARK_OFF_MM) },
  outsideNorth: { x: 6000, y: 6000 + HALF_WALL_MM + MARK_OFF_MM },
  outsideWest: { x: -(HALF_WALL_MM + MARK_OFF_MM), y: 3000 },
  outsideEast: { x: 8000 + HALF_WALL_MM + MARK_OFF_MM, y: 3000 },
}

const OUTSIDE = {
  outsideSouth: { x: 2000, y: -MID },
  outsideNorth: { x: 6000, y: 6000 + MID },
  outsideWest: { x: -MID, y: 3000 },
  outsideEast: { x: 8000 + MID, y: 3000 },
}

/** The finishes of the named stretches, and none on the rest. */
const onStretches = (finishes: Record<string, string>): Record<string, string[]> =>
  Object.fromEntries(STRIP_NAMES.map((name) => [name, name in finishes ? [finishes[name]!] : []]))

const onWestRoom = (name: string) =>
  Object.fromEntries(WEST_STRETCHES.map((stretch) => [stretch, name]))

const onEastRoom = (name: string) =>
  Object.fromEntries(
    STRIP_NAMES.filter((stretch) => stretch.startsWith('east')).map((stretch) => [stretch, name]),
  )

/** The live plan of the ground floor, with what its last drawing shows. */
function mount(project: Project) {
  const recorder = recordThePaint()
  const plan = mountRoofTool({ project, activeFloorId: 'ground' })
  const drawing = () => lastDrawingOf(recorder)
  return {
    ...plan,
    paintSurface: (ref: SurfaceRef, treatment: SurfaceTreatment) =>
      act(() => {
        plan.session.dispatch(assignSurfaceTreatment(ref, treatment))
      }),
    undo: () =>
      act(() => {
        plan.session.undo()
      }),
    stripsAt: (places: Record<string, Point>) => finishesAt(drawing(), places, viewportOf(plan)),
    marksAt: (places: Record<string, Point>) => markedAt(drawing(), places, viewportOf(plan)),
    accentLines: () => strokesOf(drawing(), ACCENT_HEX, viewportOf(plan)),
  }
}

/** The plan of the partitioned house, with the walls of the west room in the paint finish. */
function mountWithWestRoomFinished(floor: Floor = partitionedFloor()) {
  const plan = mount(houseProject(floor))
  plan.paintSurface(wallsOfRoomAt(plan.session.getProject(), WEST_POINT), FINISHES.paint)
  return plan
}

const IMAGE_IN_STONE = tiledImageTreatment(
  { scope: 'pack:starter@1.0.0', contentHash: 'hash-room' },
  { tint: colorFromHex('#7d766c') },
)

describe('the strips of the walls of a room on the plan', () => {
  it('run along every wall of that room, on its side only', () => {
    const plan = mountWithWestRoomFinished()

    expect(plan.stripsAt(STRIPS)).toEqual(onStretches(onWestRoom('paint')))
    expect(plan.stripsAt(OUTSIDE)).toEqual({
      outsideSouth: [],
      outsideNorth: [],
      outsideWest: [],
      outsideEast: [],
    })
  })

  it('end at the partition on a wall that runs past it', () => {
    const plan = mountWithWestRoomFinished()

    expect(plan.stripsAt({ before: { x: 3800, y: MID }, past: { x: 4200, y: MID } })).toEqual({
      before: ['paint'],
      past: [],
    })
  })

  it('stop at the jambs of a door', () => {
    const door = createOpening({
      type: 'single-swing-door',
      hostWallId: 'south',
      position: 2000,
      width: 900,
      height: 2000,
    })
    const plan = mountWithWestRoomFinished(partitionedFloor({ openings: [door] }))

    const jambs = {
      westOfDoor: { x: 1500, y: MID },
      inWestJamb: { x: 1600, y: MID },
      inEastJamb: { x: 2400, y: MID },
      eastOfDoor: { x: 2500, y: MID },
    }
    expect(plan.stripsAt(jambs)).toEqual({
      westOfDoor: ['paint'],
      inWestJamb: [],
      inEastJamb: [],
      eastOfDoor: ['paint'],
    })
  })

  it('give way to a whole side, and take the first color of a pattern and the tint of an image', () => {
    const plan = mount(houseProject(partitionedFloor()))
    const project = () => plan.session.getProject()
    plan.paintSurface(wallsOfRoomAt(project(), WEST_POINT), FINISHES.pattern)
    plan.paintSurface(wallsOfRoomAt(project(), EAST_POINT), IMAGE_IN_STONE)
    plan.paintSurface({ kind: 'wall-face', wallId: 'south', side: 'left' }, FINISHES.paint)

    expect(plan.stripsAt(STRIPS)).toEqual(
      onStretches({
        ...onWestRoom('pattern'),
        ...onEastRoom('stone'),
        westSouth: 'paint',
        eastSouth: 'paint',
      }),
    )
  })

  it('leave the outer side with the strip of its cladding', () => {
    const plan = mountWithWestRoomFinished()

    plan.paintSurface({ kind: 'story-exterior', floorId: 'ground' }, FINISHES.stucco)

    expect(plan.stripsAt(STRIPS)).toEqual(onStretches(onWestRoom('paint')))
    expect(plan.stripsAt(OUTSIDE)).toEqual({
      outsideSouth: ['stucco'],
      outsideNorth: ['stucco'],
      outsideWest: ['stucco'],
      outsideEast: ['stucco'],
    })
  })

  it('change at once with each paint change and its undo', () => {
    const plan = mountWithWestRoomFinished()

    plan.paintSurface(STORY_WALLS, FINISHES.stucco)

    expect(plan.stripsAt(STRIPS)).toEqual(
      onStretches({ ...onWestRoom('paint'), ...onEastRoom('stucco') }),
    )

    plan.undo()

    expect(plan.stripsAt(STRIPS)).toEqual(onStretches(onWestRoom('paint')))

    plan.undo()

    expect(plan.stripsAt(STRIPS)).toEqual(onStretches({}))
  })

  it('follow a pan of the plan without a new search for the faces of the rooms', () => {
    const plan = mountWithWestRoomFinished()
    const searches = vi.mocked(drawnIndoorFaces).mock.calls.length
    expect(searches).toBeGreaterThan(0)
    const origin = plan.clientOf({ x: 0, y: 0 })

    plan.holdSpace()
    plan.dragFromTo({ x: 1000, y: 1000 }, { x: 2000, y: 1500 })
    plan.releaseSpace()

    expect(plan.clientOf({ x: 0, y: 0 })).not.toEqual(origin)
    expect(plan.stripsAt(STRIPS)).toEqual(onStretches(onWestRoom('paint')))
    expect(drawnIndoorFaces).toHaveBeenCalledTimes(searches)
  })
})

describe('the mark of the active walls on the plan', () => {
  it.each([
    ['with a finish', true],
    ['with no finish yet', false],
  ])('runs along the stretches of the active room %s', (_, finished) => {
    const plan = finished ? mountWithWestRoomFinished() : mount(houseProject(partitionedFloor()))

    plan.activateSurface(wallsOfRoomAt(plan.session.getProject(), WEST_POINT))

    expect(plan.marksAt(MARKS)).toEqual(WEST_STRETCHES)
    expect(plan.stripsAt(STRIPS)).toEqual(onStretches(finished ? onWestRoom('paint') : {}))
    expect(plan.accentLines()).toEqual([])
  })

  it('runs along every stretch toward a room for the walls of the story, of that story only', () => {
    const upper = houseFloor([], { id: UPPER_FLOOR_ID, elevation: STOREY_MM, walls: [] })
    const plan = mount(houseProject(partitionedFloor(), upper))

    plan.activateSurface(STORY_WALLS)

    expect(plan.marksAt(MARKS)).toEqual(STRIP_NAMES)
    expect(plan.marksAt(OUTSIDE_MARKS)).toEqual([])
    expect(plan.accentLines()).toEqual([])

    plan.activateSurface({ kind: 'story-walls', floorId: UPPER_FLOOR_ID })

    expect(plan.marksAt(MARKS)).toEqual([])
  })
})
