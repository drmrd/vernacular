import { describe, expect, it } from 'vitest'
import { act, screen } from '@testing-library/react'
import {
  colorFromHex,
  roomSurfaceRef,
  solidTreatment,
  surfaceKey,
  type Point,
  type Project,
  type SurfaceRef,
} from '../../../core'
import {
  LEFT_POINT,
  PARTITION_WALL_ID,
  RIGHT_POINT,
  roomNodeAt,
  twoRoomProject,
} from '../../../core/commands/testing/room-finish-fixtures'
import { elementRefOf } from '../../../core/elements/element-ref-test-support'
import { THIS_WALL } from '../../plan/indoor-wall-test-support'
import { installFakeClock } from '../../plan/live-field-test-support'
import { PALETTE_COLOR } from '../../plan/room-finish-section-fixtures-test-support'
import { button } from '../../plan/room-finish-section-test-support'
import { pressedScope } from '../../plan/wall-finish-section-outside-fixtures-test-support'
import { areaRowIfAny, click, onlyRegion } from '../room/room-inspector-areas-test-support'
import { plainRoom } from '../room/room-inspector-ceiling-areas-test-support'
import { renderWithRoomSelected } from '../room/room-inspector-walls-test-support'
import { addShape, AN_AREA, chooseAnArea, renderWalls } from './wall-inspector-areas-test-support'

installFakeClock()

const PAINTED = solidTreatment(colorFromHex('#9aa583'), 'satin')

const faceOfPartition = (side: 'left' | 'right'): SurfaceRef => ({
  kind: 'wall-face',
  wallId: PARTITION_WALL_ID,
  side,
})

/** The two room house with a finish of its own on both sides of the wall between the rooms. */
function houseWithPaintedPartition(): Project {
  const faces = [faceOfPartition('left'), faceOfPartition('right')]
  const paint = Object.fromEntries(faces.map((face) => [surfaceKey(face), PAINTED]))
  return { ...twoRoomProject(), paint }
}

/** The inspector with the room at the point selected and "An area" chosen for its ceiling. */
async function onTheCeilingOf(project: Project, point: Point) {
  const rendered = renderWithRoomSelected(project)
  act(() => {
    rendered.selection.select(elementRefOf(roomNodeAt(project, point).id))
  })
  await click(button('Ceiling'))
  await click(button(AN_AREA))
  return rendered
}

describe('an area that is only on the ceiling, when a wall of its room is selected', () => {
  it.each([
    { wall: 'an outer wall', wallId: 'g-south', room: 'the left room', point: LEFT_POINT },
    {
      wall: 'the wall between the rooms',
      wallId: PARTITION_WALL_ID,
      room: 'the right room',
      point: RIGHT_POINT,
    },
  ])(
    'gives way on $wall to the walls of the room, for an area of $room, and keeps a color off the ceiling',
    async ({ wallId, point }) => {
      const rendered = await onTheCeilingOf(twoRoomProject(), point)
      const { session, selection, surfaceSelection } = rendered
      await addShape('Border')
      const walls = roomSurfaceRef('room-walls', roomNodeAt(session.getProject(), point))

      act(() => {
        selection.select(elementRefOf(`wall:${wallId}`))
      })

      expect(surfaceSelection.getActiveSurface()).toEqual(walls)
      expect(screen.queryByRole('textbox', { name: 'Name' })).not.toBeInTheDocument()
      await click(button(PALETTE_COLOR.name))
      expect(Object.keys(session.getProject().paint ?? {})).toEqual([surfaceKey(walls)])
    },
  )

  it.each<['left' | 'right', Point]>([
    ['left', LEFT_POINT],
    ['right', RIGHT_POINT],
  ])(
    'targets the painted %s side of the wall between the rooms, for a ceiling area of that room',
    async (side, point) => {
      const rendered = await onTheCeilingOf(houseWithPaintedPartition(), point)
      const { session, selection, surfaceSelection } = rendered
      await addShape('Border')

      act(() => {
        selection.select(elementRefOf(`wall:${PARTITION_WALL_ID}`))
      })

      expect(surfaceSelection.getActiveSurface()).toEqual(faceOfPartition(side))
      expect(pressedScope()).toEqual([THIS_WALL])
      await click(button(PALETTE_COLOR.name))
      const paint = session.getProject().paint ?? {}
      expect(Object.keys(paint)).toHaveLength(2)
      expect(paint[surfaceKey(faceOfPartition(side))]).not.toEqual(PAINTED)
      const far = faceOfPartition(side === 'left' ? 'right' : 'left')
      expect(paint[surfaceKey(far)]).toEqual(PAINTED)
    },
  )
})

describe('an area of a wall that loses its last wall part', () => {
  it('leaves the list with none chosen and no pickers, and focuses "Add an area"', async () => {
    const { session, surfaceSelection, selectWall } = renderWalls(plainRoom())
    selectWall('south', { kind: 'wall-face', wallId: 'south', side: 'left' })
    await chooseAnArea()
    await addShape('Wrap onto the ceiling')
    const room = roomNodeAt(session.getProject(), { x: 2500, y: 2000 })

    await click(button('Part 1, a band on the walls'))
    await click(button('Remove this part'))

    expect(onlyRegion(session.getProject()).parts).toHaveLength(1)
    expect(surfaceSelection.getActiveSurface()).toEqual(roomSurfaceRef('room-walls', room))
    expect(pressedScope()).toEqual([AN_AREA])
    expect(areaRowIfAny('Wrap onto the ceiling')).not.toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Name' })).not.toBeInTheDocument()
    expect(
      screen.queryByRole('group', { name: /^(Wall covering|Cladding)$/ }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: PALETTE_COLOR.name })).not.toBeInTheDocument()
    expect(button('Add an area')).toHaveFocus()
  })
})
