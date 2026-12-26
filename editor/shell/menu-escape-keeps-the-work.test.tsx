import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { addWall, createUnderlay, placeUnderlay } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { addGroundWall, renderEditorShell } from './editor-shell-test-support'

const GROUND = 'g'
const SECOND_WALL_Y_MM = 2000
const WALL_LENGTH_MM = 1000

beforeEach(() => {
  vi.stubGlobal('navigator', {})
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function renderShellWithMenus() {
  const shell = renderEditorShell({ props: { onNewProject: vi.fn(), onExportBundle: vi.fn() } })
  return { ...shell, user: userEvent.setup() }
}

type Shell = ReturnType<typeof renderShellWithMenus>

function selectTwoWalls({ session, selection }: Shell): void {
  act(() => {
    const first = addGroundWall(session)
    const start = { x: 0, y: SECOND_WALL_Y_MM }
    session.dispatch(addWall(GROUND, start, { x: WALL_LENGTH_MM, y: SECOND_WALL_Y_MM }))
    const second = `wall:${session.getProject().floors[0]!.walls.at(-1)!.id}`
    selection.setSelection([elementRefOf(first), elementRefOf(second)])
  })
}

function placeOneUnderlay({ session }: Shell): void {
  const image = { scope: 'project', contentHash: 'sha256-sketch' } as const
  act(() => {
    session.dispatch(placeUnderlay(GROUND, createUnderlay({ image, width: 400, height: 400 })))
  })
}

const button = (name: string) => screen.getByRole('button', { name })

/** Takes the focus off the controls, so that the next key is for the plan. */
function leaveTheControls(): void {
  act(() => (document.activeElement as HTMLElement).blur())
}

async function pickTool(user: UserEvent, name: RegExp): Promise<HTMLElement> {
  const tools = screen.getByRole('navigation', { name: /tools/i })
  const tool = within(tools).getByRole('radio', { name })
  await user.click(tool)
  return tool
}

async function escapeFromMenu(user: UserEvent, menuButton: string): Promise<void> {
  await user.click(button(menuButton))
  await user.keyboard('{Escape}')
}

/** Opens the Underlay flyout, puts the focus on one of its parts, and presses Escape. */
async function escapeFromUnderlay(user: UserEvent, part: () => HTMLElement): Promise<void> {
  await user.click(button('Underlay'))
  act(() => part().focus())
  expect(part()).toHaveFocus()
  await user.keyboard('{Escape}')
}

const loadImage = () => screen.getByRole('menuitem', { name: 'Load image' })

const UNDERLAY_PARTS: [string, () => HTMLElement][] = [
  ['Load image', loadImage],
  ['the opacity slider', () => within(screen.getByRole('menu')).getByRole('slider')],
  ['the Underlay button', () => button('Underlay')],
]

describe('Escape in a header menu while two walls are selected', () => {
  it('closes the Export menu, keeps the selection, and focuses Export', async () => {
    const shell = renderShellWithMenus()
    selectTwoWalls(shell)

    await escapeFromMenu(shell.user, 'Export')

    expect(screen.queryByRole('menu')).toBeNull()
    expect(shell.selection.getSelectedIds().size).toBe(2)
    expect(button('Export')).toHaveFocus()
  })

  it('leaves the next Escape to clear the selection', async () => {
    const shell = renderShellWithMenus()
    selectTwoWalls(shell)
    await escapeFromMenu(shell.user, 'Export')
    expect(shell.selection.getSelectedIds().size).toBe(2)

    await shell.user.keyboard('{Escape}')

    expect(shell.selection.getSelectedIds().size).toBe(0)
  })
})

describe('Escape in the Project menu while a tool is at work', () => {
  it('keeps the wall run, so that the next point adds a wall', async () => {
    const { user, session } = renderShellWithMenus()
    await pickTool(user, /wall/i)
    leaveTheControls()
    await user.keyboard('{Enter}')

    await escapeFromMenu(user, 'Project')

    expect(screen.queryByRole('menu')).toBeNull()
    expect(button('Project')).toHaveFocus()
    expect(screen.getByText('Tool: Wall')).toBeInTheDocument()
    leaveTheControls()
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}{Enter}')
    expect(session.getProject().floors[0]?.walls).toHaveLength(1)
  })

  it('leaves the Door tool on', async () => {
    const { user } = renderShellWithMenus()
    const door = await pickTool(user, /door/i)

    await escapeFromMenu(user, 'Project')

    expect(screen.queryByRole('menu')).toBeNull()
    expect(door).toBeChecked()
    expect(button('Project')).toHaveFocus()
  })
})

describe('Escape in the Underlay flyout', () => {
  it.each(UNDERLAY_PARTS)(
    'from %s closes it, keeps the selection, and focuses Underlay',
    async (_part, part) => {
      const shell = renderShellWithMenus()
      placeOneUnderlay(shell)
      selectTwoWalls(shell)

      await escapeFromUnderlay(shell.user, part)

      expect(screen.queryByRole('menu')).toBeNull()
      expect(shell.selection.getSelectedIds().size).toBe(2)
      expect(button('Underlay')).toHaveFocus()
    },
  )

  it('leaves the Door tool on', async () => {
    const { user } = renderShellWithMenus()
    const door = await pickTool(user, /door/i)

    await escapeFromUnderlay(user, loadImage)

    expect(screen.queryByRole('menu')).toBeNull()
    expect(door).toBeChecked()
    expect(button('Underlay')).toHaveFocus()
  })
})
