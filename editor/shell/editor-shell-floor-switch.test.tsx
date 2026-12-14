import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { screen, cleanup, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addFloor, addWall } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { WALL_NODE_ID_PREFIX } from '../commands/editor-commands-test-support'
import { renderEditorShell } from './editor-shell-test-support'

const WALL_START = { x: 0, y: 0 }
const WALL_END = { x: 2000, y: 0 }

async function renderWithGroundWallSelectedThenUpperFloorChosen() {
  const user = userEvent.setup()
  const rendered = renderEditorShell()
  const { session, selection } = rendered
  const groundFloorId = session.getProject().floors[0]!.id
  act(() => {
    session.dispatch(addFloor('Upper'))
    session.dispatch(addWall(groundFloorId, WALL_START, WALL_END))
  })
  const wall = session.getProject().floors[0]!.walls[0]!
  act(() => selection.select(elementRefOf(WALL_NODE_ID_PREFIX + wall.id)))
  await user.click(screen.getByRole('button', { name: /Upper/ }))
  // The clicked tab keeps focus, and a focused control owns the arrow keys.
  act(() => (document.activeElement as HTMLElement).blur())
  return { user, session, wall }
}

describe('EditorShell after the active floor changes with a wall selected', () => {
  beforeEach(() => {
    vi.stubGlobal('navigator', {})
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('leaves the wall of the other floor in place, with no undo step, on Delete', async () => {
    const { user, session, wall } = await renderWithGroundWallSelectedThenUpperFloorChosen()
    const dispatch = vi.spyOn(session, 'dispatch')

    await user.keyboard('{Delete}')

    expect(dispatch).not.toHaveBeenCalled()
    expect(session.getProject().floors[0]!.walls.map((entry) => entry.id)).toEqual([wall.id])
  })

  it('leaves the wall of the other floor where it was, with no undo step, on ArrowRight', async () => {
    const { user, session, wall } = await renderWithGroundWallSelectedThenUpperFloorChosen()
    const dispatch = vi.spyOn(session, 'dispatch')

    await user.keyboard('{ArrowRight}')

    expect(dispatch).not.toHaveBeenCalled()
    expect(session.getProject().floors[0]!.walls[0]).toEqual(wall)
  })
})
