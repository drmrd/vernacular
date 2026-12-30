import { act, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { expect } from 'vitest'
import { addWall } from '../../core'
import type { EditorSession } from '../../bridge'
import { renderEditorShell } from './editor-shell-test-support'

/** Set-up of the tests of where the focus goes when an element of the plan is removed. */

const WALL_SPACING_MM = 2000
const WALL_LENGTH_STEP_MM = 1000
const USUAL_WALLS = 3

/** Draws walls of 1, 2, and 3 meters on the ground floor, as many as asked for. */
function drawWalls(session: EditorSession, count: number): void {
  for (let index = 0; index < count; index += 1) {
    const y = index * WALL_SPACING_MM
    session.dispatch(addWall('g', { x: 0, y }, { x: (index + 1) * WALL_LENGTH_STEP_MM, y }))
  }
}

export function planEntries(): HTMLElement[] {
  const list = screen.getByRole('listbox', { name: 'Plan entities' })
  return within(list).getAllByRole('option')
}

export function planElements(): HTMLElement {
  return screen.getByRole('group', { name: 'Plan elements' })
}

/** The whole shell over a floor with this many walls, and their entries in the order of the walls. */
export function renderShellWithWalls(count = USUAL_WALLS) {
  const shell = renderEditorShell()
  act(() => drawWalls(shell.session, count))
  const entries = planEntries()
  expect(entries).toHaveLength(count)
  const wallKeys = shell.session.getProject().floors[0]!.walls.map((wall) => `wall:${wall.id}`)
  return { ...shell, user: userEvent.setup(), entries, wallKeys }
}

export function focusEntry(entry: HTMLElement): void {
  act(() => entry.focus())
}

/** Puts the focus on the entry and selects its element with Enter. */
export async function selectFromEntry(user: UserEvent, entry: HTMLElement): Promise<void> {
  focusEntry(entry)
  await user.keyboard('{Enter}')
}

export function wallCount(session: EditorSession): number {
  return session.getProject().floors[0]!.walls.length
}

/** The sentence is in a live region. */
export function expectSpoken(sentence: string): void {
  expect(screen.getByText(sentence).closest('[role="status"]')).not.toBeNull()
}
