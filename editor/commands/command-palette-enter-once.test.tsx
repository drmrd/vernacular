import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CommandPaletteDialog } from './command-palette'
import type { CommandContext, EditorCommand } from './command'

afterEach(cleanup)

const context = {} as CommandContext

interface PageProps {
  readonly commands: EditorCommand[]
  readonly onOpen: () => void
}

/** A button that opens the palette, as the command bar of the shell has one. */
function Page({ commands, onOpen }: PageProps) {
  const [isOpen, setIsOpen] = useState(false)
  const open = () => {
    onOpen()
    setIsOpen(true)
  }
  return (
    <>
      <button type="button" onClick={open}>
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
  const commands: EditorCommand[] = [
    { id: 'undo', label: 'Undo', keybindings: [], isEnabled: () => true, run: runUndo },
    { id: 'redo', label: 'Redo', keybindings: [], isEnabled: () => true, run: runRedo },
  ]
  const user = userEvent.setup()
  render(<Page commands={commands} onOpen={onOpen} />)
  const opener = screen.getByRole('button', { name: 'Commands' })
  await user.click(opener)
  const search = screen.getByRole('textbox', { name: 'Search commands' })
  await user.click(search)
  return { user, opener, search, onOpen, runUndo, runRedo }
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
