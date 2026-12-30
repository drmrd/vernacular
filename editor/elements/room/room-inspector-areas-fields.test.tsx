import { describe, expect, it } from 'vitest'
import { act, screen } from '@testing-library/react'
import { createFloor, createWall, type Project, type WallFaceId } from '../../../core'
import { twoRoomProject } from '../../../core/commands/testing/room-finish-fixtures'
import { GROUND_FLOOR_ID } from '../../../core/commands/testing/room-record-fixtures'
import { installFakeClock, typingUser } from '../../plan/live-field-test-support'
import { button } from '../../plan/room-finish-section-test-support'
import { typeAndPause } from '../live-inspector-test-support'
import {
  addArea,
  click,
  onlyRegion,
  renderOnAreas,
  twoRoomsWithRoundCeilings,
} from './room-inspector-areas-test-support'

installFakeClock()

const SOUTH_FACE: WallFaceId = { wallId: `${GROUND_FLOOR_ID}-south`, side: 'left' }

/** The two room house with its south wall drawn from east to west, so the room is on its right. */
function withSouthWallTurned(): Project {
  const project = twoRoomsWithRoundCeilings()
  const floors = project.floors.map((floor) => ({
    ...floor,
    walls: floor.walls.map((wall) =>
      wall.id === SOUTH_FACE.wallId ? { ...wall, start: wall.end, end: wall.start } : wall,
    ),
  }))
  return { ...project, floors }
}

/** One room in the shape of an L, with two walls on its north side and two on its east side. */
function houseOfOneEllRoom(): Project {
  const corners = [
    { x: 0, y: 0 },
    { x: 4000, y: 0 },
    { x: 4000, y: 1500 },
    { x: 2000, y: 1500 },
    { x: 2000, y: 3000 },
    { x: 0, y: 3000 },
  ]
  const walls = corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length]!, { id: `ell-${String(index)}` }),
  )
  const floor = createFloor(GROUND_FLOOR_ID, { id: GROUND_FLOOR_ID, walls })
  return { ...twoRoomProject(), floors: [floor] }
}

async function renderWithWainscot(project: Project = twoRoomsWithRoundCeilings()) {
  const rendered = await renderOnAreas(project)
  await addArea('Wainscot')
  const band = () => {
    const [part] = onlyRegion(rendered.current()).parts
    if (part?.kind !== 'band') throw new Error('the area holds no band')
    return part
  }
  return { ...rendered, band }
}

const heightField = (label: 'From' | 'To') =>
  screen.getByRole<HTMLInputElement>('textbox', { name: label })

function checklist(): string[] {
  const boxes = screen.getAllByRole<HTMLInputElement>('checkbox')
  return boxes.map((box) => box.labels?.[0]?.textContent?.trim() ?? '')
}

describe('the heights of an area of a room', () => {
  it('shows the wainscot from 0 to 900', async () => {
    await renderWithWainscot()

    expect(heightField('From')).toHaveValue('0')
    expect(heightField('To')).toHaveValue('900')
  })

  it('stores a typed height in one undo step', async () => {
    const { band, session } = await renderWithWainscot()

    await typeAndPause(heightField('To'), '1000')

    expect(band().top).toEqual({ from: 'bottom', mm: 1000 })
    session.undo()
    expect(band().top).toEqual({ from: 'bottom', mm: 900 })
  })

  it('keeps the place when a height is measured from the ceiling instead', async () => {
    const { band } = await renderWithWainscot()
    const reference = screen.getByRole('combobox', { name: /^To\b/ })

    await typingUser().selectOptions(reference, 'below the ceiling')

    expect(band().top).toEqual({ from: 'top', mm: 1500 })
    expect(heightField('To')).toHaveValue('1500')
  })
})

describe('the walls of an area of a room', () => {
  it('lists the walls of the room by their sides', async () => {
    await renderWithWainscot()

    expect(checklist()).toEqual(['South wall', 'East wall', 'North wall', 'West wall'])
  })

  it('numbers two walls on one side of the room', async () => {
    await renderWithWainscot(houseOfOneEllRoom())

    const names = ['East wall 1', 'East wall 2', 'North wall 1', 'North wall 2']
    expect(checklist().sort()).toEqual([...names, 'South wall', 'West wall'])
  })

  it('names a wall drawn the other way round by the side it stands on', async () => {
    const { band } = await renderWithWainscot(withSouthWallTurned())

    expect(checklist()).toEqual(['South wall', 'East wall', 'North wall', 'West wall'])
    await click(screen.getByRole('checkbox', { name: 'South wall' }))
    expect(band().run).toEqual({ kind: 'all', except: [{ ...SOUTH_FACE, side: 'right' }] })
  })

  it('names the walls by true north when the site is turned a quarter turn', async () => {
    const site = { northBearing: Math.PI / 2 }

    await renderWithWainscot({ ...twoRoomsWithRoundCeilings(), site })

    expect(checklist()).toEqual(['West wall', 'South wall', 'East wall', 'North wall'])
  })

  it('brings back only the wall cleared last on one undo', async () => {
    const { band, session } = await renderWithWainscot()
    await click(screen.getByRole('checkbox', { name: 'South wall' }))
    await click(screen.getByRole('checkbox', { name: 'East wall' }))

    act(() => void session.undo())

    expect(band().run).toEqual({ kind: 'all', except: [SOUTH_FACE] })
  })

  it('stores a cleared wall as left out', async () => {
    const { band } = await renderWithWainscot()

    await click(screen.getByRole('checkbox', { name: 'South wall' }))

    expect(band().run).toEqual({ kind: 'all', except: [SOUTH_FACE] })
  })
})

describe('leaving "An area" of a room', () => {
  it('makes the walls of the room active and changes no region', async () => {
    const { current, surfaceSelection } = await renderWithWainscot()
    const before = current().finishRegions

    await click(button('This room'))

    const recordId = current().roomRecords?.[0]?.id
    const walls = { kind: 'room-walls', roomRecordId: recordId }
    expect(surfaceSelection.getActiveSurface()).toMatchObject(walls)
    expect(current().finishRegions).toBe(before)
  })
})
