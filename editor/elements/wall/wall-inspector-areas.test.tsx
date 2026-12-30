import { describe, expect, it } from 'vitest'
import { act, screen } from '@testing-library/react'
import {
  addWall,
  createWall,
  finishRegionRef,
  roomSurfaceRef,
  storyExteriorRef,
  type Project,
  type WallFaceId,
} from '../../../core'
import {
  LEFT_POINT,
  PARTITION_WALL_ID,
  RIGHT_POINT,
  roomNodeAt,
  twoRoomProject,
} from '../../../core/commands/testing/room-finish-fixtures'
import {
  GROUND_FLOOR_ID,
  twoLoopsWithoutRecords,
} from '../../../core/commands/testing/room-record-fixtures'
import { ALL_WALLS, THIS_WALL } from '../../plan/indoor-wall-test-support'
import { installFakeClock } from '../../plan/live-field-test-support'
import {
  pressedNames,
  pressedScope,
  scopeNames,
  scopeOption,
} from '../../plan/wall-finish-section-outside-fixtures-test-support'
import { areaRow, areaRowIfAny, click } from '../room/room-inspector-areas-test-support'
import {
  AN_AREA,
  addShape,
  chooseAnArea,
  facesOfBand,
  newestRegion,
  offeredShapes,
  renderWalls,
  seedArea,
  seededRegion,
} from './wall-inspector-areas-test-support'

installFakeClock()

const INTO_THE_RIGHT_ROOM: WallFaceId = { wallId: PARTITION_WALL_ID, side: 'right' }
const CLICKED = { kind: 'wall-face' as const, ...INTO_THE_RIGHT_ROOM }
const SOUTH_OUTDOORS = `${GROUND_FLOOR_ID}-south`
const ROOM_SHAPES = [
  'Wainscot',
  'Frieze',
  'Stripe',
  'Accent panel',
  'Diagonal',
  'Wrap around the corners',
  'Wrap onto the ceiling',
  'Custom shape',
]

/** The partition clicked on its face toward the right room, in a house with an area in each room. */
function clickedOnTheRightRoom() {
  const rendered = renderWalls(twoRoomProject())
  seedArea(rendered.session, 'Left dado', LEFT_POINT)
  seedArea(rendered.session, 'Right dado', RIGHT_POINT)
  rendered.selectWall(PARTITION_WALL_ID, CLICKED)
  return rendered
}

/** The two room house with its left room divided again, so the partition runs along two rooms. */
function withTheLeftRoomDivided(): Project {
  const project = twoRoomProject()
  const cross = createWall({ x: 0, y: 1500 }, { x: 2000, y: 1500 }, { id: 'cross' })
  const floors = project.floors.map((floor) =>
    floor.id === GROUND_FLOOR_ID ? { ...floor, walls: [...floor.walls, cross] } : floor,
  )
  return { ...project, floors }
}

describe('"Applies to" for a wall clicked on a face toward a room', () => {
  it('offers the walls of the room, this wall, and an area', () => {
    clickedOnTheRightRoom()

    expect(scopeNames()).toEqual([ALL_WALLS, THIS_WALL, AN_AREA])
  })

  it('lists under "An area" the areas of the room of the clicked face', async () => {
    clickedOnTheRightRoom()

    await chooseAnArea()

    expect(areaRow('Right dado')).toBeInTheDocument()
    expect(areaRowIfAny('Left dado')).not.toBeInTheDocument()
  })

  it('offers the shapes of an area of a room', async () => {
    clickedOnTheRightRoom()
    await chooseAnArea()

    expect(await offeredShapes(ROOM_SHAPES)).toEqual(ROOM_SHAPES)
  })

  it('starts a shape of one wall on the clicked face', async () => {
    const { session } = clickedOnTheRightRoom()
    await chooseAnArea()

    await addShape('Accent panel')

    expect(facesOfBand(newestRegion(session))).toEqual([`${PARTITION_WALL_ID} right`])
  })
})

describe('a wall selected on the plan with nothing clicked', () => {
  it('lists the areas of the room along the first stretch of the shown side', async () => {
    const { session, selectWall } = renderWalls(withTheLeftRoomDivided())
    seedArea(session, 'First room dado', { x: 1000, y: 750 })
    seedArea(session, 'Second room dado', { x: 1000, y: 2250 })

    selectWall(PARTITION_WALL_ID)
    await chooseAnArea()

    expect(areaRow('First room dado')).toBeInTheDocument()
    expect(areaRowIfAny('Second room dado')).not.toBeInTheDocument()
  })
})

describe('a wall clicked on the piece that an area draws', () => {
  it('opens on "An area" with that area chosen', () => {
    const { session, selectWall } = renderWalls(twoRoomProject())
    seedArea(session, 'Left dado', LEFT_POINT)
    seedArea(session, 'Left stripe', LEFT_POINT)

    selectWall(PARTITION_WALL_ID, finishRegionRef(seededRegion(session, 'Left dado')))

    expect(pressedScope()).toEqual([AN_AREA])
    expect(areaRow('Left dado')).toHaveAttribute('aria-pressed', 'true')
    expect(areaRow('Left stripe')).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Left dado')
  })
})

/** The partition opened on the area of the right room, by a click on the piece that it draws. */
function openedOnTheRightArea() {
  const rendered = renderWalls(twoRoomProject())
  seedArea(rendered.session, 'Right dado', RIGHT_POINT)
  const region = seededRegion(rendered.session, 'Right dado')
  rendered.selectWall(PARTITION_WALL_ID, finishRegionRef(region))
  const room = roomNodeAt(rendered.session.getProject(), RIGHT_POINT)
  return { ...rendered, roomWalls: roomSurfaceRef('room-walls', room) }
}

describe('a click on an area of a wall with an outdoor face', () => {
  it.each<[string, Parameters<typeof seedArea>[2], string]>([
    ['a room', LEFT_POINT, 'A'],
    ['the outside', 'outside', 'Outside'],
  ])('shows the face of an area of %s, with its row chosen', (_, at, face) => {
    const { session, selectWall } = renderWalls(twoRoomProject())
    seedArea(session, 'Dado', at)

    selectWall(`${GROUND_FLOOR_ID}-south`, finishRegionRef(seededRegion(session, 'Dado')))

    expect(pressedNames()).toEqual([face])
    expect(pressedScope()).toEqual([AN_AREA])
    expect(areaRow('Dado')).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('leaving a chosen area of a wall', () => {
  it('closes the list on "All walls of the room" and works on those walls', async () => {
    const { surfaceSelection, roomWalls } = openedOnTheRightArea()

    await click(scopeOption(ALL_WALLS))

    expect(pressedScope()).toEqual([ALL_WALLS])
    expect(areaRowIfAny('Right dado')).not.toBeInTheDocument()
    expect(surfaceSelection.getActiveSurface()).toEqual(roomWalls)
  })

  it('closes the list on "This wall" and works on that side of the wall', async () => {
    const { surfaceSelection } = openedOnTheRightArea()

    await click(scopeOption(THIS_WALL))

    expect(pressedScope()).toEqual([THIS_WALL])
    expect(areaRowIfAny('Right dado')).not.toBeInTheDocument()
    expect(surfaceSelection.getActiveSurface()).toEqual(CLICKED)
  })

  it('closes the list on a click beside the area that makes the walls of the room active', () => {
    const { surfaceSelection, roomWalls } = openedOnTheRightArea()

    act(() => surfaceSelection.select(roomWalls))

    expect(pressedScope()).toEqual([ALL_WALLS])
    expect(areaRowIfAny('Right dado')).not.toBeInTheDocument()
  })
})

/** Adds an area from the clicked face, beside one that stays, and takes the adding back. */
async function addedAndUndone(
  { session, selectWall }: ReturnType<typeof renderWalls>,
  { wallId, at, shape }: { wallId: string; at: Parameters<typeof seedArea>[2]; shape: string },
) {
  seedArea(session, 'Kept band', at)
  selectWall(wallId, { kind: 'wall-face', wallId, side: 'right' })
  await chooseAnArea()
  await addShape(shape)
  act(() => {
    session.undo()
  })
}

function expectListWithNoneChosen(): void {
  expect(pressedScope()).toEqual([AN_AREA])
  expect(areaRow('Kept band')).toHaveAttribute('aria-pressed', 'false')
  expect(screen.queryByRole('textbox', { name: 'Name' })).not.toBeInTheDocument()
  expect(
    screen.queryByRole('group', { name: /^(Wall covering|Cladding)$/ }),
  ).not.toBeInTheDocument()
}

describe('the undo of the adding of the chosen area of a wall', () => {
  it('keeps the list of the room, and works on the walls of the room', async () => {
    const rendered = renderWalls(twoRoomProject())

    await addedAndUndone(rendered, { wallId: PARTITION_WALL_ID, at: RIGHT_POINT, shape: 'Stripe' })

    const room = roomNodeAt(rendered.session.getProject(), RIGHT_POINT)
    expectListWithNoneChosen()
    expect(rendered.surfaceSelection.getActiveSurface()).toEqual(roomSurfaceRef('room-walls', room))
  })

  it('keeps the list of the outside, and works on the story', async () => {
    const rendered = renderWalls(twoRoomProject())

    await addedAndUndone(rendered, { wallId: SOUTH_OUTDOORS, at: 'outside', shape: 'Base' })

    expectListWithNoneChosen()
    expect(rendered.surfaceSelection.getActiveSurface()).toEqual(storyExteriorRef(GROUND_FLOOR_ID))
  })
})

/** A house of one room with a wainscot, its east wall opened on that area. */
function openedOnTheEastWall() {
  const rendered = renderWalls(twoLoopsWithoutRecords())
  seedArea(rendered.session, 'Dado', { x: 2000, y: 1500 })
  const region = seededRegion(rendered.session, 'Dado')
  rendered.selectWall(`${GROUND_FLOOR_ID}-east`, finishRegionRef(region))
  return rendered
}

/** Draws three walls that make a second room of the ground floor, on the far side of its east wall. */
function closeARoomEastOfTheEastWall(session: ReturnType<typeof renderWalls>['session']): void {
  const corners = [
    { x: 4000, y: 0 },
    { x: 7000, y: 0 },
    { x: 7000, y: 3000 },
    { x: 4000, y: 3000 },
  ]
  corners.slice(1).forEach((end, index) => {
    act(() => {
      session.dispatch(addWall(GROUND_FLOOR_ID, corners[index]!, end))
    })
  })
}

describe('a chosen area that leaves the wall', () => {
  it('gives way to the walls of the room that is now along the wall', () => {
    const { session, surfaceSelection } = openedOnTheEastWall()
    expect(pressedNames()).toEqual(['A'])

    act(() => {
      session.dispatch(addWall(GROUND_FLOOR_ID, { x: 3000, y: 0 }, { x: 3000, y: 3000 }))
    })

    // The record of the room stays with the west part, which the east wall does not face.
    const { scope } = seededRegion(session, 'Dado')
    const westRoom = roomNodeAt(session.getProject(), { x: 1500, y: 1500 })
    expect(scope).toEqual({ kind: 'room', roomRecordId: westRoom.recordId })
    const room = roomNodeAt(session.getProject(), { x: 3500, y: 1500 })
    expect(surfaceSelection.getActiveSurface()).toEqual(roomSurfaceRef('room-walls', room))
    expect(pressedNames()).toEqual(['A'])
    expect(pressedScope()).toEqual([ALL_WALLS])
  })

  it('gives way to the room that closes against its outdoor side, and keeps that side', () => {
    const { session, selectWall, surfaceSelection } = renderWalls(twoLoopsWithoutRecords())
    seedArea(session, 'Sill band', 'outside')
    const region = seededRegion(session, 'Sill band')
    selectWall(`${GROUND_FLOOR_ID}-east`, finishRegionRef(region))
    expect(pressedNames()).toEqual(['Outside'])

    closeARoomEastOfTheEastWall(session)

    const room = roomNodeAt(session.getProject(), { x: 5500, y: 1500 })
    expect(surfaceSelection.getActiveSurface()).toEqual(roomSurfaceRef('room-walls', room))
    expect(pressedNames()).toEqual(['B'])
    expect(pressedScope()).toEqual([ALL_WALLS])
  })
})
