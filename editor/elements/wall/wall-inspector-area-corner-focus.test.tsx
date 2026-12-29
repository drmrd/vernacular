import { describe, expect, it } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { GROUND_FLOOR_ID } from '../../../core/commands/testing/room-record-fixtures'
import { installFakeClock, typingUser } from '../../plan/live-field-test-support'
import { mountKeyboardOwners } from '../../plan/selection-keyboard-test-support'
import { click } from '../room/room-inspector-areas-test-support'
import { withShape } from './wall-inspector-area-diagram-test-support'

installFakeClock()

/** A custom shape on the selected south wall, under the keys of the whole editor. */
async function customShapeUnderPlanKeys() {
  const { session, selection } = await withShape('Custom shape')
  mountKeyboardOwners({ session, selection, floorId: GROUND_FLOOR_ID })
  return { walls: () => session.getProject().floors[0]!.walls }
}

describe('a change of the corners in their table, with the plan keys mounted', () => {
  it.each([
    ['Add a corner', 'Corner 5, from the right'],
    ['Remove corner 2', 'Corner 1, from the right'],
    ['Remove corner 1', 'Corner 1, from the left'],
  ])('leaves an arrow key to a field of the named corner after "%s"', async (name, field) => {
    const { walls } = await customShapeUnderPlanKeys()
    const before = walls()

    await click(screen.getByRole('button', { name }))
    await typingUser().keyboard('{ArrowRight}')

    expect(walls()).toEqual(before)
    expect(screen.getByRole('textbox', { name: field })).toHaveFocus()
    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    expect(walls()).not.toEqual(before)
  })
})
