import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, within, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ActiveToolProvider } from './active-tool-provider'
import { OpeningToolProvider } from '../plan/opening-tool-context'
import { ToolsPanel } from './tools-panel'
import { BUILTIN_TOOLS } from './builtin-tools'
import { ToolRegistryProvider } from './tool-registry-context'
import { createToolRegistry, type ToolEntry } from './tool-entry'

afterEach(cleanup)

const ANNOTATE_ORDER = 5

const stamp: ToolEntry = {
  id: 'test-stamp',
  label: 'Stamp',
  cursor: 'crosshair',
  chip: { section: 'annotate', order: ANNOTATE_ORDER },
}

function renderPanelWith(extra: readonly ToolEntry[], initialTool?: string, omit?: string) {
  const builtins = BUILTIN_TOOLS.tools.filter((entry) => entry.id !== omit)
  return render(
    <ToolRegistryProvider registry={createToolRegistry([...builtins, ...extra])}>
      <ActiveToolProvider {...(initialTool === undefined ? {} : { initialTool })}>
        <OpeningToolProvider>
          <ToolsPanel />
        </OpeningToolProvider>
      </ActiveToolProvider>
    </ToolRegistryProvider>,
  )
}

function annotateRadioNames(): string[] {
  const section = screen.getByText('Annotate').closest('section') as HTMLElement
  return within(section)
    .getAllByRole('radio')
    .map((radio) => radio.getAttribute('aria-label') ?? radio.textContent ?? '')
}

describe('ToolsPanel drawing from the tool registry', () => {
  it('lists a registered tool in its section by order and lets the user pick it', async () => {
    renderPanelWith([stamp])

    expect(annotateRadioNames()).toEqual(['Dimension', 'Label', 'Stamp'])
    await userEvent.click(screen.getByRole('radio', { name: 'Stamp' }))
    expect(screen.getByRole('radio', { name: 'Stamp' })).toHaveAttribute('aria-checked', 'true')
  })

  it('gives no radio to a registered tool without a chip', () => {
    renderPanelWith([{ id: 'test-hidden', label: 'Hidden', cursor: 'default' }])

    expect(screen.queryByRole('radio', { name: 'Hidden' })).toBeNull()
  })

  it('keeps registry order for chips placed at the same order', () => {
    const first: ToolEntry = { ...stamp, id: 'test-first', label: 'First' }
    const second: ToolEntry = { ...stamp, id: 'test-second', label: 'Second' }
    renderPanelWith([first, second])

    expect(annotateRadioNames()).toEqual(['Dimension', 'Label', 'First', 'Second'])
  })

  it('shows no Stairs radio when the registry lacks the stair tool', () => {
    renderPanelWith([], undefined, 'place-stair')

    expect(screen.queryByRole('radio', { name: /^stairs/i })).toBeNull()
    expect(screen.getByRole('radio', { name: /^fireplace/i })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /^chimney/i })).toBeInTheDocument()
  })

  it('gives Select the tab stop when the active tool has no chip', () => {
    const hidden: ToolEntry = { id: 'test-hidden', label: 'Hidden', cursor: 'default' }
    renderPanelWith([hidden], 'test-hidden')

    expect(screen.getByRole('radio', { name: /^select$/i })).toHaveAttribute('tabindex', '0')
  })

  it('draws the Door and Window chips in the Draw section and checks the one clicked', async () => {
    renderPanelWith([])

    const section = screen.getByText('Draw').closest('section') as HTMLElement
    const door = within(section).getByRole('radio', { name: /^door/i })
    const window = within(section).getByRole('radio', { name: /^window/i })

    await userEvent.click(window)
    expect(window).toHaveAttribute('aria-checked', 'true')
    expect(door).toHaveAttribute('aria-checked', 'false')

    await userEvent.click(door)
    expect(door).toHaveAttribute('aria-checked', 'true')
    expect(window).toHaveAttribute('aria-checked', 'false')
  })
})
