import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, screen, within } from '@testing-library/react'
import { placeFurniture, removeElements } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { sofaPiece } from '../commands/editor-commands-test-support'
import {
  expectSpoken,
  focusEntry,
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

describe('removing the wall with the focus by other ways than the Delete key', () => {
  it('ends as the Delete key does when the palette runs "Delete selection"', async () => {
    const { user, session, entries } = renderShellWithWalls()
    await selectFromEntry(user, entries[0]!)
    await user.keyboard('{Control>}k{/Control}')

    await user.keyboard('Delete selection{Enter}')

    expect(wallCount(session)).toBe(2)
    expect(entries[1]).toHaveFocus()
    expectSpoken('Deleted Wall 1')
  })

  it('focuses the neighbor of a wall that is cut', async () => {
    const { user, session, entries } = renderShellWithWalls()
    await selectFromEntry(user, entries[0]!)

    await user.keyboard('{Control>}x{/Control}')

    expect(wallCount(session)).toBe(2)
    expect(entries[1]).toHaveFocus()
  })

  it('focuses the neighbor of a placed piece that an undo removes', async () => {
    const { user, session, entries } = renderShellWithWalls()
    act(() => session.dispatch(placeFurniture('g', sofaPiece('sofa'))))
    const piece = planEntries()[3]!
    focusEntry(piece)

    await user.keyboard('{Control>}z{/Control}')

    expect(piece).not.toBeInTheDocument()
    expect(entries[2]).toHaveFocus()
  })
})

describe('a wall that goes while the focus is outside the plan list', () => {
  it('leaves the focus on a tool button', async () => {
    const { user, session, entries, wallKeys } = renderShellWithWalls()
    focusEntry(entries[0]!)
    const tools = screen.getByRole('navigation', { name: /tools/i })
    const tool = within(tools).getByRole('radio', { name: /door/i })
    await user.click(tool)

    act(() => session.dispatch(removeElements([elementRefOf(wallKeys[0]!)])))

    expect(tool).toHaveFocus()
  })

  it('leaves the focus in an inspector field', async () => {
    const { user, session, entries, wallKeys } = renderShellWithWalls()
    await selectFromEntry(user, entries[1]!)
    const field = screen.getByLabelText(/thickness/i, { selector: 'input' })
    await user.click(field)

    act(() => session.dispatch(removeElements([elementRefOf(wallKeys[0]!)])))

    expect(field).toHaveFocus()
  })
})
