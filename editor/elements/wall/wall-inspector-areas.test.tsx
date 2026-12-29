import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { createWall, finishRegionRef, type Project, type WallFaceId } from '../../../core'
import {
  LEFT_POINT,
  PARTITION_WALL_ID,
  RIGHT_POINT,
  twoRoomProject,
} from '../../../core/commands/testing/room-finish-fixtures'
import { GROUND_FLOOR_ID } from '../../../core/commands/testing/room-record-fixtures'
import { ALL_WALLS, THIS_WALL } from '../../plan/indoor-wall-test-support'
import { installFakeClock } from '../../plan/live-field-test-support'
import {
  pressedScope,
  scopeNames,
} from '../../plan/wall-finish-section-outside-fixtures-test-support'
import { areaRow, areaRowIfAny } from '../room/room-inspector-areas-test-support'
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
const ROOM_SHAPES = ['Wainscot', 'Frieze', 'Stripe', 'Accent panel', 'Wrap around the corners']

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
