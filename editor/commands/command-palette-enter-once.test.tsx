import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { CommandPaletteDialog } from './command-palette'
import type { CommandContext, EditorCommand } from './command'

// The window outlives each test, so no test leaves an Enter held for the next one.
afterEach(() => {
  fireEvent.keyUp(document.body, { key: 'Enter' })
  cleanup()
})

const context = {} as CommandContext

interface PageProps {
  readonly commands: EditorCommand[]
  readonly onOpen: () => void
  readonly onOpenerKeyDown: () => void
}

/** A button that opens the palette, as the command bar of the shell has one. */
function Page({ commands, onOpen, onOpenerKeyDown }: PageProps) {
  const [isOpen, setIsOpen] = useState(false)
  const open = () => {
    onOpen()
    setIsOpen(true)
  }
  return (
    <>
      <button type="button" onClick={open} onKeyDown={onOpenerKeyDown}>
        Commands
      </button>
      {isOpen && (
        <CommandPaletteDialog
          commands={commands}
          context={context}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  )
}

async function openThePalette() {
  const runUndo = vi.fn()
  const runRedo = vi.fn()
  const onOpen = vi.fn()
  const onOpenerKeyDown = vi.fn()
  const commands: EditorCommand[] = [
    { id: 'undo', label: 'Undo', keybindings: [], isEnabled: () => true, run: runUndo },
    { id: 'redo', label: 'Redo', keybindings: [], isEnabled: () => true, run: runRedo },
  ]
  const user = userEvent.setup()
  render(<Page commands={commands} onOpen={onOpen} onOpenerKeyDown={onOpenerKeyDown} />)
  const opener = screen.getByRole('button', { name: 'Commands' })
  await user.click(opener)
  const search = screen.getByRole('textbox', { name: 'Search commands' })
  await user.click(search)
  return { user, opener, search, onOpen, onOpenerKeyDown, runUndo, runRedo }
}

describe('one Enter in the search field of the palette', () => {
  it.each([
    ['the command that the typed text finds', 'redo', 1],
    ['the first row when nothing is typed', '', 0],
  ])('runs %s, and presses no button with the focus it gives back', async (_what, text, redos) => {
    const { user, opener, onOpen, runUndo, runRedo } = await openThePalette()

    await user.keyboard(`${text}{Enter}`)

    expect(runRedo).toHaveBeenCalledTimes(redos)
    expect(runUndo).toHaveBeenCalledTimes(1 - redos)
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(opener).toHaveFocus()
  })

  it('has its default prevented', async () => {
    const { search, runUndo } = await openThePalette()

    const isDefaultAllowed = fireEvent.keyDown(search, { key: 'Enter' })

    expect(runUndo).toHaveBeenCalledTimes(1)
    expect(isDefaultAllowed).toBe(false)
  })

  it('keeps the palette open and runs nothing when no command matches', async () => {
    const { user, runUndo, runRedo } = await openThePalette()

    await user.keyboard('zzz{Enter}')

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(runUndo).not.toHaveBeenCalled()
    expect(runRedo).not.toHaveBeenCalled()
  })
})

// user-event never marks a keydown as a repeat, so the repeats are fired by hand.
const repeatEnterOn = (target: HTMLElement) =>
  fireEvent.keyDown(target, { key: 'Enter', repeat: true })

describe('a repeat of Enter in the open palette', () => {
  it.each([
    ['the search field', (search: HTMLElement) => search],
    ['a focused row', () => screen.getByRole('button', { name: 'Redo' })],
  ])('runs nothing from %s and keeps the palette open', async (_where, targetOf) => {
    const { search, runUndo, runRedo } = await openThePalette()

    const isDefaultAllowed = repeatEnterOn(targetOf(search))

    expect(runUndo).not.toHaveBeenCalled()
    expect(runRedo).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(isDefaultAllowed).toBe(false)
  })
})

/** Runs the first command, Undo, with an Enter that is still down afterwards. */
async function runWithAHeldEnter(reachTheRunner: (user: UserEvent) => Promise<void>) {
  const palette = await openThePalette()
  await reachTheRunner(palette.user)
  await palette.user.keyboard('{Enter>}')
  expect(palette.runUndo).toHaveBeenCalledTimes(1)
  expect(palette.opener).toHaveFocus()
  return palette
}

const stayInTheSearchField = async () => {}

const placesTheRunIsFrom = [
  ['the search field', stayInTheSearchField],
  ['a focused row', (user: UserEvent) => user.tab()],
] as const

describe('the Enter that ran a command, while it is held', () => {
  it.each(placesTheRunIsFrom)(
    'presses nothing after a run from %s until it is released',
    async (_where, reach) => {
      const { user, opener, onOpen } = await runWithAHeldEnter(reach)

      fireEvent.keyUp(opener, { key: 'Shift' })

      expect([repeatEnterOn(opener), repeatEnterOn(opener)]).toEqual([false, false])
      await user.keyboard('{/Enter}{Enter}')
      expect(screen.getByRole('dialog')).toBeInTheDocument()
      expect(onOpen).toHaveBeenCalledTimes(2)
    },
  )

  it.each(placesTheRunIsFrom)(
    'reaches no key handler of the opener after a run from %s until it is released',
    async (_where, reach) => {
      const { user, opener, onOpenerKeyDown } = await runWithAHeldEnter(reach)
      onOpenerKeyDown.mockClear()

      const isDefaultAllowed = repeatEnterOn(opener)

      expect(onOpenerKeyDown).not.toHaveBeenCalled()
      expect(isDefaultAllowed).toBe(false)
      await user.keyboard('{/Enter}{Enter}')
      expect(onOpenerKeyDown).toHaveBeenCalledTimes(1)
    },
  )

  it('leaves the repeats of a later press to the browser once it is released', async () => {
    const { user, opener } = await runWithAHeldEnter(stayInTheSearchField)

    await user.keyboard('{/Enter}')

    expect(repeatEnterOn(opener)).toBe(true)
  })

  it('ends at a fresh press when the release never arrives', async () => {
    const { opener } = await runWithAHeldEnter(stayInTheSearchField)

    expect(fireEvent.keyDown(opener, { key: 'Enter' })).toBe(true)
    expect(repeatEnterOn(opener)).toBe(true)
  })
})
