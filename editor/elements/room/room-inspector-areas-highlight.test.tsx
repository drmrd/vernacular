import { describe, expect, it } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { GROUND_FLOOR_ID } from '../../../core/commands/testing/room-record-fixtures'
import { installFakeClock, typingUser } from '../../plan/live-field-test-support'
import { button } from '../../plan/room-finish-section-test-support'
import {
  addArea,
  renderOnAreas,
  twoRoomsWithRoundCeilings,
} from './room-inspector-areas-test-support'

installFakeClock()

const SOUTH_FACE = { kind: 'wall-face', wallId: `${GROUND_FLOOR_ID}-south`, side: 'left' }

/** A wainscot in the left room, with the pointer on the row of its south wall. */
async function pointAtSouthWall() {
  const rendered = await renderOnAreas(twoRoomsWithRoundCeilings())
  await addArea('Wainscot')
  const user = typingUser()
  const row = screen.getByRole('checkbox', { name: 'South wall' })
  await user.hover(row)
  const lit = () => rendered.surfaceSelection.getHighlightedSurface()
  return { ...rendered, user, row, lit }
}

describe('the wall that a row of an area points at', () => {
  it('is lit until the pointer leaves its row', async () => {
    const { user, row, lit } = await pointAtSouthWall()
    expect(lit()).toMatchObject(SOUTH_FACE)

    await user.unhover(row)

    expect(lit()).toBeNull()
  })

  it('is no longer lit after "This room", which reports no leave of the row', async () => {
    const { lit } = await pointAtSouthWall()

    fireEvent.click(button('This room'))

    expect(lit()).toBeNull()
  })
})
