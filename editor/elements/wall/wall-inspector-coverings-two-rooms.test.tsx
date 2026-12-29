import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { colorFromHex, solidTreatment, surfaceKey, tiledImageTreatment } from '../../../core'
import {
  LEFT_POINT,
  RIGHT_POINT,
  roomSurfaceAt,
  twoRoomProject,
} from '../../../core/commands/testing/room-finish-fixtures'
import { GROUND_FLOOR_ID } from '../../../core/commands/testing/room-record-fixtures'
import { BRICK, GRASS } from '../../paint/texture-picker-test-support'
import {
  ALL_WALLS,
  FOLLOWS_ITS_ROOMS,
  ROOMS_DIFFER,
  THIS_WALL,
  chosenCoverings,
  coveringOf,
  coveringOption,
  painted,
  sameAsTheRoomButton,
  statusLine,
  wallsOfRoomAt,
  type Finish,
} from '../../plan/indoor-wall-test-support'
import {
  option,
  pressedScope,
  scopeOption,
} from '../../plan/wall-finish-section-outside-fixtures-test-support'
import { LEFT_SIDE, inspectPartition } from './wall-inspector-coverings-test-support'
import { inspect, whole } from './wall-inspector-live-test-support'

afterEach(cleanup)

/** The south wall of the two room house: its inner side runs along the left room, then the right. */
const SOUTH_SIDE = whole('g-south', 'left')
const TINT = colorFromHex('#6e2b2b')
const MAROON = solidTreatment(TINT, 'matte')

const inspectSouth = (project = twoRoomProject()) => inspect('g-south', project, GROUND_FLOOR_ID)

/** The south wall with the walls of its second room active, as a click inside that room leaves it. */
function inspectFromRightRoom(project = twoRoomProject()) {
  const user = userEvent.setup()
  const rendered = inspectSouth(project)
  const rightWalls = () => roomSurfaceAt(rendered.session.getProject(), RIGHT_POINT, 'room-walls')
  act(() => rendered.surfaces.select(rightWalls()))
  return { ...rendered, user, rightWalls }
}

describe('a visit to "This wall" on the second room along a side', () => {
  it('comes back to the walls of that room', async () => {
    const { surfaces, user, rightWalls } = inspectFromRightRoom()
    await user.click(scopeOption(THIS_WALL))
    expect(surfaces.getActiveSurface()).toEqual(SOUTH_SIDE)

    await user.click(scopeOption(ALL_WALLS))

    expect(surfaces.getActiveSurface()).toEqual(rightWalls())
  })

  it('goes back to the walls of that room on "Same as the room"', async () => {
    const project = painted(twoRoomProject(), [() => SOUTH_SIDE, MAROON])
    const { surfaces, paint, user, rightWalls } = inspectFromRightRoom(project)
    await user.click(scopeOption(THIS_WALL))

    await user.click(sameAsTheRoomButton())

    expect(paint() ?? {}).toEqual({})
    expect(surfaces.getActiveSurface()).toEqual(rightWalls())
    expect(pressedScope()).toEqual([ALL_WALLS])
  })

  it('comes back to that room after an undo gave the room another id', async () => {
    const { session, surfaces, user, rightWalls } = inspectFromRightRoom()
    await user.click(coveringOption('Subway tile'))
    await user.click(scopeOption(THIS_WALL))
    act(() => {
      session.undo()
    })

    await user.click(scopeOption(ALL_WALLS))

    expect(surfaces.getActiveSurface()).toEqual(rightWalls())
  })
})

describe('the room that is kept across "This wall"', () => {
  it('belongs to the shown side, so A does not go to the room of B', async () => {
    const project = painted(twoRoomProject(), [() => LEFT_SIDE, MAROON])
    const user = userEvent.setup()
    const { session, surfaces } = inspectPartition(project)
    const wallsAt = (point: typeof LEFT_POINT) =>
      roomSurfaceAt(session.getProject(), point, 'room-walls')
    await user.click(option('B'))
    expect(surfaces.getActiveSurface()).toEqual(wallsAt(RIGHT_POINT))
    await user.click(option('A'))
    expect(pressedScope()).toEqual([THIS_WALL])

    await user.click(scopeOption(ALL_WALLS))

    expect(surfaces.getActiveSurface()).toEqual(wallsAt(LEFT_POINT))
  })
})

/** The south wall under "This wall", with a finish on the walls of its left room and its right. */
async function renderThisWall(left: Finish[1], right?: Finish[1]) {
  const finishes: Finish[] = [[wallsOfRoomAt(LEFT_POINT), left]]
  if (right !== undefined) finishes.push([wallsOfRoomAt(RIGHT_POINT), right])
  const project = painted(twoRoomProject(), ...finishes)
  const user = userEvent.setup()
  const rendered = inspectSouth(project)
  await user.click(option('A'))
  await user.click(scopeOption(THIS_WALL))
  return { ...rendered, user, project }
}

describe('"This wall" along one papered room and one bare one', () => {
  it('shows nothing as chosen, and says that the rooms differ', async () => {
    await renderThisWall(coveringOf('striped-wallpaper'))

    expect(chosenCoverings()).toEqual([])
    expect(screen.getByRole('radio', { name: 'No image' })).not.toBeChecked()
    expect(statusLine(ROOMS_DIFFER)).not.toBeNull()
    expect(screen.queryByText(FOLLOWS_ITS_ROOMS)).not.toBeInTheDocument()
  })
})

describe.each([
  { name: 'color', finish: MAROON, covering: 'Plain color' },
  { name: 'paper', finish: coveringOf('striped-wallpaper'), covering: 'Striped wallpaper' },
])('"This wall" along two rooms with the same $name', ({ finish, covering }) => {
  it('shows that finish as chosen, and says that it is the one of its rooms', async () => {
    await renderThisWall(finish, finish)

    expect(coveringOption(covering)).toBeChecked()
    expect(screen.queryByText(ROOMS_DIFFER)).not.toBeInTheDocument()
    expect(statusLine(FOLLOWS_ITS_ROOMS)).not.toBeNull()
  })
})

describe('"This wall" along two rooms with different images', () => {
  it('leaves "No image" unchosen, and a click on it gives the side a plain color', async () => {
    const { paint, user, project } = await renderThisWall(
      tiledImageTreatment(GRASS.reference, { tint: TINT }),
      tiledImageTreatment(BRICK.reference, { tint: TINT }),
    )
    const noImage = screen.getByRole('radio', { name: 'No image' })
    expect(noImage).not.toBeChecked()

    await user.click(noImage)

    expect(paint()).toEqual({
      ...project.paint,
      [surfaceKey(SOUTH_SIDE)]: expect.objectContaining({ kind: 'solid' }),
    })
  })
})
