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

interface PanelOptions {
  readonly extra?: readonly ToolEntry[]
  readonly initialTool?: string
  readonly omit?: string
}

function renderPanelWith({ extra = [], initialTool, omit }: PanelOptions = {}) {
  const builtins = BUILTIN_TOOLS.tools.filter((entry) => entry.id !== omit)
  return renderRegistry([...builtins, ...extra], initialTool)
}

function renderRegistry(entries: readonly ToolEntry[], initialTool?: string) {
  return render(
    <ToolRegistryProvider registry={createToolRegistry(entries)}>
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

const hiddenActive: ToolEntry = { id: 'test-hidden', label: 'Hidden', cursor: 'default' }

function tabStopNames(): string[] {
  return screen
    .getAllByRole('radio')
    .filter((radio) => radio.getAttribute('tabindex') === '0')
    .map((radio) => radio.getAttribute('aria-label') ?? radio.textContent ?? '')
}

describe('ToolsPanel drawing from the tool registry', () => {
  it('lists a registered tool in its section by order and lets the user pick it', async () => {
    renderPanelWith({ extra: [stamp] })

    expect(annotateRadioNames()).toEqual(['Dimension', 'Label', 'Stamp'])
    await userEvent.click(screen.getByRole('radio', { name: 'Stamp' }))
    expect(screen.getByRole('radio', { name: 'Stamp' })).toHaveAttribute('aria-checked', 'true')
  })

  it('gives no radio to a registered tool without a chip', () => {
    renderPanelWith({ extra: [{ id: 'test-hidden', label: 'Hidden', cursor: 'default' }] })

    expect(screen.queryByRole('radio', { name: 'Hidden' })).toBeNull()
  })

  it('keeps registry order for chips placed at the same order', () => {
    const first: ToolEntry = { ...stamp, id: 'test-first', label: 'First' }
    const second: ToolEntry = { ...stamp, id: 'test-second', label: 'Second' }
    renderPanelWith({ extra: [first, second] })

    expect(annotateRadioNames()).toEqual(['Dimension', 'Label', 'First', 'Second'])
  })

  it('shows no Stairs radio when the registry lacks the stair tool', () => {
    renderPanelWith({ omit: 'place-stair' })

    expect(screen.queryByRole('radio', { name: /^stairs/i })).toBeNull()
    expect(screen.getByRole('radio', { name: /^fireplace/i })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /^chimney/i })).toBeInTheDocument()
  })

  it('gives Select the tab stop when the active tool has no chip', () => {
    const hidden: ToolEntry = { id: 'test-hidden', label: 'Hidden', cursor: 'default' }
    renderPanelWith({ extra: [hidden], initialTool: 'test-hidden' })

    expect(screen.getByRole('radio', { name: /^select$/i })).toHaveAttribute('tabindex', '0')
  })

  it('draws the Door and Window chips in the Draw section and checks the one clicked', async () => {
    renderPanelWith()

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

  describe('tab stop when the active tool has no chip', () => {
    it('falls to the first chip of the panel when Select is not registered', () => {
      const tools = BUILTIN_TOOLS.tools.filter((entry) => entry.id !== 'select')
      renderRegistry([...tools, hiddenActive], 'test-hidden')

      expect(screen.getByRole('radio', { name: /^wall/i })).toHaveAttribute('tabindex', '0')
      expect(tabStopNames()).toHaveLength(1)
    })

    it('lets the Door chip hold the fallback tab stop', () => {
      const opening = BUILTIN_TOOLS.tools.filter((entry) => entry.id === 'place-opening')
      renderRegistry([...opening, hiddenActive], 'test-hidden')

      expect(screen.getByRole('radio', { name: /^door/i })).toHaveAttribute('tabindex', '0')
      expect(tabStopNames()).toHaveLength(1)
    })

    it('skips placeholders and gives the tab stop to the first registered chip', () => {
      const periodTool: ToolEntry = {
        id: 'test-period',
        label: 'Period Test',
        cursor: 'crosshair',
        chip: { section: 'period', order: 5 },
      }
      renderRegistry([periodTool, hiddenActive], 'test-hidden')

      expect(screen.getByRole('radio', { name: 'Period Test' })).toHaveAttribute('tabindex', '0')
      expect(screen.getByRole('radio', { name: /^fireplace/i })).toHaveAttribute('tabindex', '-1')
      expect(tabStopNames()).toHaveLength(1)
    })
  })
})
