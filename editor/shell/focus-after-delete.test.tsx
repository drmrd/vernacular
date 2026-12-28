import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { placeOpening, createOpening, placeFurniture, addWall } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { sofaPiece } from '../commands/editor-commands-test-support'
import { addGroundWall, renderEditorShell } from './editor-shell-test-support'
import {
  expectSpoken,
  focusEntry,
  planElements,
  planEntries,
  renderShellWithWalls,
  selectFromEntry,
  wallCount,
} from './focus-after-delete-test-support'

beforeEach(() => {
  vi.stubGlobal('navigator', {})
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('deleting the wall whose entry has the focus', () => {
  it.each(['{Delete}', '{Backspace}'])(
    'with %s focuses the next wall without selecting it, and says what was deleted',
    async (key) => {
      const { user, session, selection, entries } = renderShellWithWalls()
      await selectFromEntry(user, entries[0]!)

      await user.keyboard(key)

      expect(wallCount(session)).toBe(2)
      expect(entries[1]).toHaveFocus()
      expect(entries[1]).toHaveAttribute('aria-selected', 'false')
      expect(selection.getSelectedIds().size).toBe(0)
      expectSpoken('Deleted Wall 1')
    },
  )

  it('focuses the wall before when the last one is deleted', async () => {
    const { user, entries } = renderShellWithWalls()
    await selectFromEntry(user, entries[2]!)

    await user.keyboard('{Delete}')

    expect(entries[1]).toHaveFocus()
    expectSpoken('Deleted Wall 3')
  })

  it('focuses the plan when the only wall is deleted', async () => {
    const { user, entries } = renderShellWithWalls(1)
    await selectFromEntry(user, entries[0]!)

    await user.keyboard('{Delete}')

    expect(planElements()).toHaveFocus()
    expectSpoken('Deleted Wall 1')
  })
})

describe('undoing that delete', () => {
  it('brings the wall back and leaves the focus on the neighbor', async () => {
    const { user, session, entries } = renderShellWithWalls()
    await selectFromEntry(user, entries[0]!)
    await user.keyboard('{Delete}')

    await user.keyboard('{Control>}z{/Control}')

    expect(wallCount(session)).toBe(3)
    expect(entries[1]).toHaveFocus()
  })

  it('brings the only wall back and leaves the focus on the plan', async () => {
    const { user, session, entries } = renderShellWithWalls(1)
    await selectFromEntry(user, entries[0]!)
    await user.keyboard('{Delete}')

    await user.keyboard('{Control>}z{/Control}')

    expect(wallCount(session)).toBe(1)
    expect(planElements()).toHaveFocus()
  })
})

describe('deleting several elements at once', () => {
  it('focuses the wall that is left and counts the two that went', async () => {
    const { user, session, selection, entries, wallKeys } = renderShellWithWalls()
    act(() => selection.setSelection(wallKeys.slice(0, 2).map(elementRefOf)))
    focusEntry(entries[0]!)

    await user.keyboard('{Delete}')

    expect(wallCount(session)).toBe(1)
    expect(entries[2]).toHaveFocus()
    expectSpoken('Deleted 2 elements')
  })

  it('focuses a surviving wall when the focused wall goes with its opening', async () => {
    const { user, session, entries, wallKeys } = renderShellWithWalls()
    const door = createOpening({
      id: 'door',
      type: 'single-swing-door',
      hostWallId: elementRefOf(wallKeys[0]!).id,
      position: 500,
      width: 600,
    })
    act(() => session.dispatch(placeOpening('g', door)))
    expect(planEntries()).toHaveLength(4)
    await selectFromEntry(user, entries[0]!)

    await user.keyboard('{Delete}')

    expect(session.getProject().floors[0]!.openings).toHaveLength(0)
    expect(entries[1]).toHaveFocus()
  })
})

describe('the sentence of a delete', () => {
  async function deleteTheFirstWall() {
    const shell = renderShellWithWalls()
    await selectFromEntry(shell.user, shell.entries[0]!)
    await shell.user.keyboard('{Delete}')
    expectSpoken('Deleted Wall 1')
    return shell
  }

  it('ends at the next selection', async () => {
    const { user, entries } = await deleteTheFirstWall()

    await selectFromEntry(user, entries[2]!)

    expect(screen.queryByText('Deleted Wall 1')).toBeNull()
  })

  it('ends at the next change of the project', async () => {
    const { session } = await deleteTheFirstWall()

    act(() => void addGroundWall(session))

    expect(screen.queryByText('Deleted Wall 1')).toBeNull()
  })

  it('leaves out a piece that an undo had removed before', async () => {
    const { user, session, selection, wallKeys } = renderShellWithWalls()
    act(() => {
      session.dispatch(placeFurniture('g', sofaPiece('sofa')))
      session.undo()
      selection.setSelection(['furniture:sofa', wallKeys[0]!].map(elementRefOf))
    })

    await user.keyboard('{Delete}')

    expectSpoken('Deleted Wall 1')
  })
})

/** Chooses the tool on the rail, then leaves its chip so that keys go to the plan. */
async function armTool(user: UserEvent, name: string): Promise<void> {
  await user.click(screen.getByRole('radio', { name }))
  act(() => (document.activeElement as HTMLElement).blur())
}

describe('a delete while a tool other than Select is armed', () => {
  it('leaves no sentence behind that says a door is deleted after an undo', async () => {
    const { session } = renderEditorShell()
    const user = userEvent.setup()
    const doors = () => session.getProject().floors[0]!.openings
    const wallId = elementRefOf(addGroundWall(session)).id
    // A door that the armed tool did not place, so that no "Door placed" stands over the region.
    const door = createOpening({
      id: 'door',
      type: 'single-swing-door',
      hostWallId: wallId,
      position: 500,
      width: 600,
    })
    act(() => void session.dispatch(placeOpening('g', door)))
    await armTool(user, 'Door')
    await selectFromEntry(user, planEntries().at(-1)!)

    await user.keyboard('{Delete}')
    expect(doors()).toHaveLength(0)
    expectSpoken('Selection cleared')
    await user.keyboard('{Control>}z{/Control}')

    expect(doors()).toHaveLength(1)
    expect(screen.queryByText(/^Deleted /)).toBeNull()
  })

  it('keeps the corners of a roof outline when a wall is deleted from the plan list', async () => {
    const STEPS = 30
    const WALL_Y_MM = -8000
    const WALL_LENGTH_MM = 3000
    const { session } = renderEditorShell()
    const user = userEvent.setup()
    act(() => {
      session.dispatch(addWall('g', { x: 0, y: WALL_Y_MM }, { x: WALL_LENGTH_MM, y: WALL_Y_MM }))
    })
    await armTool(user, 'Roof')
    const shapes = screen.getByRole('radiogroup', { name: 'Shape' })
    await user.click(within(shapes).getByRole('radio', { name: 'Corners' }))
    act(() => (document.activeElement as HTMLElement).blur())
    await user.keyboard('{Enter}' + '{ArrowRight}'.repeat(STEPS) + '{Enter}')

    await selectFromEntry(user, planEntries()[0]!)
    await user.keyboard('{Delete}')
    expect(wallCount(session)).toBe(0)
    await user.keyboard('{ArrowUp}'.repeat(STEPS) + '{Enter}')
    // Back to the first corner, which closes the outline.
    await user.keyboard('{ArrowLeft}'.repeat(STEPS) + '{ArrowDown}'.repeat(STEPS) + '{Enter}')

    const roofs = session.getProject().floors[0]!.roofs ?? []
    expect(roofs.map((roof) => roof.outline.length)).toEqual([3])
  })
})
