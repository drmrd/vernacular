import { useLayoutEffect } from 'react'
import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createEnvironmentSessionStore, type EnvironmentSessionStore } from '../../bridge'
import { DEFAULT_ENVIRONMENT_STATE, type ViewStyle } from '../../core'
import type { ViewMode } from '../viewport/view-mode'
import { CommandPaletteDialog } from './command-palette'
import { createViewStyleCommand } from './view-style-commands'
import { useKeybindings } from './use-keybindings'
import { DiscardDialog } from '../shell/discard-dialog'
import type { CommandContext, EditorCommand } from './command'

afterEach(cleanup)

function Probe({ commands, context }: { commands: EditorCommand[]; context: CommandContext }) {
  useKeybindings(commands, context)
  return (
    <>
      <input data-testid="field" />
      <div contentEditable suppressContentEditableWarning data-testid="editable" />
      <button type="button" data-testid="control">
        Draw wall
      </button>
    </>
  )
}

describe('useKeybindings', () => {
  it('runs the matching enabled command on a keydown', () => {
    const context = {} as CommandContext
    const run = vi.fn()
    const command: EditorCommand = {
      id: 'palette',
      label: 'Palette',
      keybindings: ['Mod+K'],
      isEnabled: () => true,
      run,
    }
    render(<Probe commands={[command]} context={context} />)

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })

    expect(run).toHaveBeenCalledTimes(1)
  })

  it('ignores keystrokes typed into a form field', () => {
    const context = {} as CommandContext
    const run = vi.fn()
    const command: EditorCommand = {
      id: 'palette',
      label: 'Palette',
      keybindings: ['Mod+K'],
      isEnabled: () => true,
      run,
    }
    render(<Probe commands={[command]} context={context} />)

    fireEvent.keyDown(screen.getByTestId('field'), { key: 'k', ctrlKey: true })

    expect(run).not.toHaveBeenCalled()
  })

  it('ignores an arrow key aimed at a focused button, which roves its own group', () => {
    const context = {} as CommandContext
    const run = vi.fn()
    const command: EditorCommand = {
      id: 'nudge',
      label: 'Nudge',
      keybindings: ['ArrowRight'],
      isEnabled: () => true,
      run,
    }
    render(<Probe commands={[command]} context={context} />)

    fireEvent.keyDown(screen.getByTestId('control'), { key: 'ArrowRight' })

    expect(run).not.toHaveBeenCalled()
  })

  it('still runs a shortcut a focused button does not own, such as Delete', () => {
    const context = {} as CommandContext
    const run = vi.fn()
    const command: EditorCommand = {
      id: 'delete-selection',
      label: 'Delete selection',
      keybindings: ['Delete'],
      isEnabled: () => true,
      run,
    }
    render(<Probe commands={[command]} context={context} />)

    fireEvent.keyDown(screen.getByTestId('control'), { key: 'Delete' })

    expect(run).toHaveBeenCalledTimes(1)
  })

  it('does nothing when no command matches', () => {
    const context = {} as CommandContext
    const run = vi.fn()
    const command: EditorCommand = {
      id: 'palette',
      label: 'Palette',
      keybindings: ['Mod+K'],
      isEnabled: () => true,
      run,
    }
    render(<Probe commands={[command]} context={context} />)

    fireEvent.keyDown(window, { key: 'q', ctrlKey: true })

    expect(run).not.toHaveBeenCalled()
  })
})

function bind(id: string, keybinding: string, run: () => void): EditorCommand {
  return { id, label: id, keybindings: [keybinding], isEnabled: () => true, run }
}

function openDiscardDialog() {
  return <DiscardDialog open projectName="Hubbard House" onConfirm={vi.fn()} onCancel={vi.fn()} />
}

function renderBehindDiscardDialog(commands: EditorCommand[]): HTMLElement {
  render(
    <>
      <Probe commands={commands} context={{} as CommandContext} />
      {openDiscardDialog()}
    </>,
  )
  return document.activeElement as HTMLElement
}

describe('useKeybindings and the browser default', () => {
  it('prevents the default of a bound save chord behind an open dialog and does not save', () => {
    const save = vi.fn()
    const cancel = renderBehindDiscardDialog([bind('save', 'Mod+S', save)])

    expect(fireEvent.keyDown(cancel, { key: 's', ctrlKey: true })).toBe(false)
    expect(save).not.toHaveBeenCalled()
  })

  it('prevents the default of the bound palette chord behind an open dialog and does not run it', () => {
    const openPalette = vi.fn()
    const cancel = renderBehindDiscardDialog([bind('open-command-palette', 'Mod+K', openPalette)])

    expect(fireEvent.keyDown(cancel, { key: 'k', ctrlKey: true })).toBe(false)
    expect(openPalette).not.toHaveBeenCalled()
  })

  it('prevents the default of a bound chord with no dialog open and runs the command once', () => {
    const save = vi.fn()
    render(<Probe commands={[bind('save', 'Mod+S', save)]} context={{} as CommandContext} />)

    expect(fireEvent.keyDown(document.body, { key: 's', ctrlKey: true })).toBe(false)
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('leaves the default of a chord nothing binds, with or without a dialog open', () => {
    const commands = [bind('save', 'Mod+S', vi.fn())]
    const { unmount } = render(<Probe commands={commands} context={{} as CommandContext} />)
    expect(fireEvent.keyDown(document.body, { key: 'r', ctrlKey: true })).toBe(true)
    unmount()

    const cancel = renderBehindDiscardDialog(commands)

    expect(fireEvent.keyDown(cancel, { key: 'r', ctrlKey: true })).toBe(true)
  })

  it('leaves the default of a bound chord typed into a text field and does not run it', () => {
    const save = vi.fn()
    render(<Probe commands={[bind('save', 'Mod+S', save)]} context={{} as CommandContext} />)

    expect(fireEvent.keyDown(screen.getByTestId('field'), { key: 's', ctrlKey: true })).toBe(true)
    expect(save).not.toHaveBeenCalled()
  })

  it('leaves the default of a chord whose command is not enabled', () => {
    const undo = vi.fn()
    const commands = [{ ...bind('undo', 'Mod+Z', undo), isEnabled: () => false }]
    render(<Probe commands={commands} context={{} as CommandContext} />)

    expect(fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true })).toBe(true)
    expect(undo).not.toHaveBeenCalled()
  })
})

// Presses a key from a layout effect: React runs it in the same commit that puts the tree on the
// page, before the browser paints and before any passive effect, which is the earliest moment a
// user or a test can see the editor and act on it.
function PressOnCommit({ press }: { press: () => void }) {
  useLayoutEffect(press, [press])
  return null
}

describe('useKeybindings at the first commit', () => {
  it('runs a bound command for a key pressed in the commit that shows the editor', () => {
    const openPalette = vi.fn()
    let pressedDefaultKept: boolean | null = null
    const press = () => {
      const chord = { key: 'k', ctrlKey: true, bubbles: true, cancelable: true }
      pressedDefaultKept = document.body.dispatchEvent(new KeyboardEvent('keydown', chord))
    }
    render(
      <>
        <Probe
          commands={[bind('open-command-palette', 'Mod+K', openPalette)]}
          context={{} as CommandContext}
        />
        <PressOnCommit press={press} />
      </>,
    )

    expect(openPalette).toHaveBeenCalledTimes(1)
    expect(pressedDefaultKept).toBe(false)
  })
})

function styleCommandOver(mode: ViewMode, style: ViewStyle = 'daylight') {
  const environment = createEnvironmentSessionStore({ ...DEFAULT_ENVIRONMENT_STATE, style })
  const command = createViewStyleCommand({ mode, setMode: vi.fn() }, environment)
  return { environment, commands: [command] }
}

function renderStyleProbe(mode: ViewMode): EnvironmentSessionStore {
  const { environment, commands } = styleCommandOver(mode)
  render(<Probe commands={commands} context={{} as CommandContext} />)
  return environment
}

const PLATFORMS = [
  { name: 'a Mac', platform: 'MacIntel' },
  { name: 'a non-Mac platform', platform: 'Win32' },
]

describe('useKeybindings and the T key that switches the view style', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('flips the style once and prevents the default of a bare T in the split view', () => {
    const environment = renderStyleProbe('split')

    expect(fireEvent.keyDown(document.body, { key: 't' })).toBe(false)
    expect(environment.getEnvironment().style).toBe('drafting')
  })

  it('flips the style the same way with Caps Lock on', () => {
    const environment = renderStyleProbe('split')

    expect(fireEvent.keyDown(document.body, { key: 'T', shiftKey: false })).toBe(false)
    expect(environment.getEnvironment().style).toBe('drafting')
  })

  it('flips the style once in the 3D-only view', () => {
    const environment = renderStyleProbe('preview')

    fireEvent.keyDown(document.body, { key: 't' })

    expect(environment.getEnvironment().style).toBe('drafting')
  })

  it('leaves the style and the browser default alone in the plan-only view', () => {
    const environment = renderStyleProbe('plan')

    expect(fireEvent.keyDown(document.body, { key: 't' })).toBe(true)
    expect(environment.getEnvironment().style).toBe('daylight')
  })

  describe.each(PLATFORMS)('on $name', ({ platform }) => {
    it.each(['ctrlKey', 'metaKey', 'altKey', 'shiftKey'])(
      'does not run the command for T with %s held, and keeps the browser default',
      (modifier) => {
        vi.spyOn(window.navigator, 'platform', 'get').mockReturnValue(platform)
        const environment = renderStyleProbe('split')

        expect(fireEvent.keyDown(document.body, { key: 't', [modifier]: true })).toBe(true)
        expect(environment.getEnvironment().style).toBe('daylight')
      },
    )
  })

  it.each(['field', 'editable'])('leaves T typed into the %s to the field', (testId) => {
    const environment = renderStyleProbe('split')

    expect(fireEvent.keyDown(screen.getByTestId(testId), { key: 't' })).toBe(true)
    expect(environment.getEnvironment().style).toBe('daylight')
  })

  it('does not run behind the open discard dialog', () => {
    const { environment, commands } = styleCommandOver('split')
    const cancel = renderBehindDiscardDialog(commands)

    fireEvent.keyDown(cancel, { key: 't' })

    expect(environment.getEnvironment().style).toBe('daylight')
  })

  it('types into the palette search field and does not run while the palette is open', async () => {
    const { environment, commands } = styleCommandOver('split')
    render(
      <>
        <Probe commands={commands} context={{} as CommandContext} />
        <CommandPaletteDialog
          commands={commands}
          context={{} as CommandContext}
          onClose={vi.fn()}
        />
      </>,
    )

    await userEvent.type(screen.getByRole('textbox', { name: 'Search commands' }), 't')

    expect(screen.getByRole('textbox', { name: 'Search commands' })).toHaveValue('t')
    expect(environment.getEnvironment().style).toBe('daylight')
  })
})
