import { describe, expect, it } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { GROUND_FLOOR_ID } from '../../../core/commands/testing/room-record-fixtures'
import { installFakeClock, typingUser } from '../../plan/live-field-test-support'
import { mountKeyboardOwners } from '../../plan/selection-keyboard-test-support'
import { click } from '../room/room-inspector-areas-test-support'
import { onlyPart, withShape } from './wall-inspector-area-diagram-test-support'

installFakeClock()

/** A custom shape on the selected south wall, under the keys of the whole editor. */
async function customShapeUnderPlanKeys() {
  const { session, selection } = await withShape('Custom shape')
  mountKeyboardOwners({ session, selection, floorId: GROUND_FLOOR_ID })
  return { session, walls: () => session.getProject().floors[0]!.walls }
}

const press = (name: string) => click(screen.getByRole('button', { name }))

// Three corners have no Remove button, so a removal from four leaves "Add a corner".
const CHANGES_OF_FOUR_CORNERS = [
  ['Add a corner', 'Add a corner'],
  ['Remove corner 2', 'Add a corner'],
  ['Remove corner 1', 'Add a corner'],
] as const

describe('a change of the corners in their table, with the plan keys mounted', () => {
  it.each(CHANGES_OF_FOUR_CORNERS)(
    'keeps an arrow key from the plan after "%s", with the focus on "%s"',
    async (name, focused) => {
      const { walls } = await customShapeUnderPlanKeys()
      const before = walls()

      await press(name)
      await typingUser().keyboard('{ArrowRight}')

      expect(walls()).toEqual(before)
      expect(screen.getByRole('button', { name: focused })).toHaveFocus()
      fireEvent.keyDown(document.body, { key: 'ArrowRight' })
      expect(walls()).not.toEqual(before)
    },
  )

  it.each(CHANGES_OF_FOUR_CORNERS)(
    'takes "%s" back with Ctrl+Z and still keeps an arrow key from the plan',
    async (name) => {
      const { session, walls } = await customShapeUnderPlanKeys()
      const before = onlyPart(session)
      const wallsBefore = walls()

      await press(name)
      expect(onlyPart(session)).not.toEqual(before)
      await typingUser().keyboard('{Control>}z{/Control}')
      expect(onlyPart(session)).toEqual(before)
      await typingUser().keyboard('{ArrowRight}')

      expect(walls()).toEqual(wallsBefore)
    },
  )

  it('adds a second corner on Enter after "Add a corner"', async () => {
    const { session } = await customShapeUnderPlanKeys()

    await press('Add a corner')
    await typingUser().keyboard('{Enter}')

    expect(onlyPart(session)).toHaveProperty('corners.length', 6)
  })

  it.each([
    ['Remove corner 3', 'Remove corner 2'],
    ['Remove corner 1', 'Remove corner 1'],
  ])('gives the focus after "%s" of five corners to "%s"', async (name, focused) => {
    await customShapeUnderPlanKeys()
    await press('Add a corner')

    await press(name)

    expect(screen.getByRole('button', { name: focused })).toHaveFocus()
  })

  it('focuses "Add a corner" after a click that does not focus it', async () => {
    await customShapeUnderPlanKeys()
    const add = screen.getByRole('button', { name: 'Add a corner' })
    expect(add).not.toHaveFocus()

    fireEvent.click(add)

    expect(add).toHaveFocus()
  })
})
