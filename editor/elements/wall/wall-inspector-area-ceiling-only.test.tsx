import { describe, expect, it } from 'vitest'
import { act, screen } from '@testing-library/react'
import { roomSurfaceRef, surfaceKey } from '../../../core'
import {
  LEFT_POINT,
  PARTITION_WALL_ID,
  roomNodeAt,
  twoRoomProject,
} from '../../../core/commands/testing/room-finish-fixtures'
import { elementRefOf } from '../../../core/elements/element-ref-test-support'
import { installFakeClock } from '../../plan/live-field-test-support'
import { PALETTE_COLOR } from '../../plan/room-finish-section-fixtures-test-support'
import { button } from '../../plan/room-finish-section-test-support'
import { pressedScope } from '../../plan/wall-finish-section-outside-fixtures-test-support'
import { areaRowIfAny, click, onlyRegion } from '../room/room-inspector-areas-test-support'
import { plainRoom, renderOnCeilingAreas } from '../room/room-inspector-ceiling-areas-test-support'
import { addShape, AN_AREA, chooseAnArea, renderWalls } from './wall-inspector-areas-test-support'

installFakeClock()

describe('an area that is only on the ceiling, when a wall of its room is selected', () => {
  it('gives way to the walls of the room, so that a color does not paint the ceiling', async () => {
    const { session, selection, surfaceSelection } = await renderOnCeilingAreas(twoRoomProject())
    await addShape('Border')
    const walls = roomSurfaceRef('room-walls', roomNodeAt(session.getProject(), LEFT_POINT))

    act(() => {
      selection.select(elementRefOf(`wall:${PARTITION_WALL_ID}`))
    })

    expect(surfaceSelection.getActiveSurface()).toEqual(walls)
    expect(screen.queryByRole('textbox', { name: 'Name' })).not.toBeInTheDocument()
    await click(button(PALETTE_COLOR.name))
    expect(Object.keys(session.getProject().paint ?? {})).toEqual([surfaceKey(walls)])
  })
})

describe('an area of a wall that loses its last wall part', () => {
  it('leaves the list with none chosen and no pickers, and focuses "Add an area"', async () => {
    const { session, surfaceSelection, selectWall } = renderWalls(plainRoom())
    selectWall('south', { kind: 'wall-face', wallId: 'south', side: 'left' })
    await chooseAnArea()
    await addShape('Wrap onto the ceiling')
    const room = roomNodeAt(session.getProject(), { x: 2500, y: 2000 })

    await click(button('Part 1, band'))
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
