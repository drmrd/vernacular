import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import type { LibraryItem } from '../../core'
import { AssetRegistry } from '../../session/testing'
import { FURNITURE_ROTATION_STEP_DEGREES } from '../plan/place-furniture'
import { renderEditorShell } from '../shell/editor-shell-test-support'
import {
  MID_CENTURY_CHAIR_NAME,
  PACK_SCOPE,
  VICTORIAN_TABLE_NAME,
  libraryItem,
  listingSource,
} from './library-test-support'

const MOST_TABS_TO_THE_CHAIR = 100
// One arrow press right and one up from the origin, where the marker starts.
const MARKER = { x: 100, y: 100 }
const ONE_TURNED_CHAIR = { position: MARKER, rotation: FURNITURE_ROTATION_STEP_DEGREES }
const TABLE = libraryItem({
  name: VICTORIAN_TABLE_NAME,
  reference: { scope: PACK_SCOPE, contentHash: 'h2' },
})

beforeEach(() => {
  vi.stubGlobal('navigator', {})
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function renderShellWithOneChair(otherItems: LibraryItem[] = []) {
  const source = listingSource(PACK_SCOPE, [libraryItem(), ...otherItems])
  const registry = new AssetRegistry([{ kind: 'pack', source }])
  const { session } = renderEditorShell({ registry })
  const furniture = () => session.getProject().floors[0]?.furniture ?? []
  return { user: userEvent.setup(), session, furniture }
}

async function tabTo(user: UserEvent, target: HTMLElement): Promise<void> {
  for (
    let tabs = 0;
    tabs < MOST_TABS_TO_THE_CHAIR && document.activeElement !== target;
    tabs += 1
  ) {
    await user.tab()
  }
  expect(target).toHaveFocus()
}

async function pressEnterOnTheChair(user: UserEvent): Promise<HTMLElement> {
  await user.click(screen.getByRole('button', { name: 'Library' }))
  const chair = await screen.findByRole('button', { name: MID_CENTURY_CHAIR_NAME })
  await tabTo(user, chair)
  await user.keyboard('{Enter}')
  return chair
}

/** Arms the chair from the keyboard, then moves the marker and turns the piece one step. */
async function armMoveAndTurn(otherItems: LibraryItem[] = []) {
  const shell = renderShellWithOneChair(otherItems)
  const chair = await pressEnterOnTheChair(shell.user)
  expect(chair).toHaveAttribute('aria-pressed', 'true')
  await shell.user.keyboard('{ArrowRight}{ArrowUp}r')
  return { ...shell, chair }
}

describe('Enter on the pressed chair of the library', () => {
  it('places the chair at the marker with its turn, and keeps the focus', async () => {
    const { user, chair, furniture } = await armMoveAndTurn()

    await user.keyboard('{Enter}')

    expect(furniture()).toMatchObject([ONE_TURNED_CHAIR])
    expect(chair).toHaveFocus()
  })

  it('places a second chair at the next press', async () => {
    const { user, chair, furniture } = await armMoveAndTurn()

    await user.keyboard('{Enter}{Enter}')

    expect(furniture()).toMatchObject([ONE_TURNED_CHAIR, ONE_TURNED_CHAIR])
    expect(chair).toHaveFocus()
  })

  it.each([
    ['Space on', (user: UserEvent) => user.keyboard(' ')],
    ['a click on', (user: UserEvent, chair: HTMLElement) => user.click(chair)],
  ])('keeps the turn after %s the pressed chair, which places nothing', async (_way, choose) => {
    const { user, chair, furniture } = await armMoveAndTurn()

    await choose(user, chair)

    expect(furniture()).toHaveLength(0)
    await user.keyboard('{Enter}')
    expect(furniture()).toMatchObject([ONE_TURNED_CHAIR])
  })
})

describe('Enter on another item while the chair is armed and turned', () => {
  it('arms that item, and places it without the turn at the next press', async () => {
    const { user, chair, furniture } = await armMoveAndTurn([TABLE])
    const table = screen.getByRole('button', { name: VICTORIAN_TABLE_NAME })
    await tabTo(user, table)

    await user.keyboard('{Enter}')

    expect(table).toHaveAttribute('aria-pressed', 'true')
    expect(chair).toHaveAttribute('aria-pressed', 'false')
    expect(furniture()).toHaveLength(0)

    await user.keyboard('{Enter}')

    expect(furniture()).toMatchObject([
      { assetRef: TABLE.reference, position: MARKER, rotation: 0 },
    ])
  })
})

describe('an Enter that arms the chair and is held', () => {
  it('places nothing and leaves the chair pressed', async () => {
    const { user, furniture } = renderShellWithOneChair()
    const chair = await pressEnterOnTheChair(user)

    const isDefaultAllowed = fireEvent.keyDown(chair, { key: 'Enter', repeat: true })

    expect(isDefaultAllowed).toBe(false)
    expect(chair).toHaveAttribute('aria-pressed', 'true')
    expect(furniture()).toHaveLength(0)
  })
})

describe('Enter on the chair of the library while another tool is active', () => {
  it('arms the chair and places nothing', async () => {
    const { user, session, furniture } = renderShellWithOneChair()
    const tools = screen.getByRole('navigation', { name: /tools/i })
    await user.click(within(tools).getByRole('radio', { name: /wall/i }))
    expect(screen.getByText('Tool: Wall')).toBeInTheDocument()

    const chair = await pressEnterOnTheChair(user)

    expect(chair).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Tool: Furniture')).toBeInTheDocument()
    expect(furniture()).toHaveLength(0)
    expect(session.getProject().floors[0]?.walls).toHaveLength(0)
  })
})
