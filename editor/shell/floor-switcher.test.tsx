import { StrictMode } from 'react'
import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FloorSwitcher } from './floor-switcher'

afterEach(cleanup)

const CEILING_MM = 2438

const floors = [
  { id: 'f1', name: 'Ground', elevation: 0, defaultCeilingHeight: CEILING_MM },
  { id: 'f2', name: 'Upper', elevation: 0, defaultCeilingHeight: CEILING_MM },
]

const groundOnly = [
  { id: 'ground', name: 'Ground', elevation: 0, defaultCeilingHeight: CEILING_MM },
]

const threeStories = [
  { id: 'ground', name: 'Ground', elevation: 0, defaultCeilingHeight: CEILING_MM },
  { id: 'basement', name: 'Basement', elevation: -3000, defaultCeilingHeight: CEILING_MM },
  { id: 'upper', name: '2nd Floor', elevation: 3000, defaultCeilingHeight: CEILING_MM },
]

describe('FloorSwitcher selection and ordering', () => {
  it('lists every floor, marks the active floor, and reports the clicked selection', async () => {
    const onSelectFloor = vi.fn()
    const user = userEvent.setup()

    render(
      <FloorSwitcher
        floors={floors}
        activeFloorId="f1"
        onSelectFloor={onSelectFloor}
        onAddFloor={vi.fn()}
      />,
    )

    const ground = screen.getByRole('button', { name: /Ground/ })
    const upper = screen.getByRole('button', { name: /Upper/ })

    expect(ground).toHaveAttribute('aria-pressed', 'true')
    expect(upper).toHaveAttribute('aria-pressed', 'false')

    await user.click(upper)

    expect(onSelectFloor).toHaveBeenCalledTimes(1)
    expect(onSelectFloor).toHaveBeenCalledWith('f2')
  })

  it('orders floors from the highest elevation down so basements sit at the bottom', () => {
    render(
      <FloorSwitcher
        floors={threeStories}
        activeFloorId="ground"
        onSelectFloor={vi.fn()}
        onAddFloor={vi.fn()}
      />,
    )

    const tabs = screen
      .getAllByRole('button')
      .filter((button) => button.classList.contains('ds-segmented__option'))

    expect(tabs.map((tab) => tab.textContent)).toEqual(['2nd Floor', 'Ground', 'Basement'])
  })

  it('routes the floor tabs through the design-system Segmented option vocabulary', () => {
    render(
      <FloorSwitcher
        floors={floors}
        activeFloorId="f1"
        onSelectFloor={vi.fn()}
        onAddFloor={vi.fn()}
      />,
    )

    const ground = screen.getByRole('button', { name: /Ground/ })
    const upper = screen.getByRole('button', { name: /Upper/ })

    for (const tab of [ground, upper]) {
      expect(tab).toHaveClass('ds-segmented__option')
      expect(tab).not.toHaveClass('floor-switcher__tab')
    }

    expect(ground).toHaveClass('is-active')
    expect(ground).toHaveAttribute('aria-pressed', 'true')
    expect(upper).not.toHaveClass('is-active')
  })
})

describe('FloorSwitcher floor creation and rename', () => {
  it('renders Add floor as a design-system button', () => {
    render(
      <FloorSwitcher
        floors={floors}
        activeFloorId="f1"
        onSelectFloor={vi.fn()}
        onAddFloor={vi.fn()}
      />,
    )
    expect(screen.getByRole('button', { name: /add floor/i })).toHaveClass('ds-button')
  })

  it('still fires onAddFloor when the Add floor button is clicked', async () => {
    const onAddFloor = vi.fn()
    const user = userEvent.setup()

    render(
      <FloorSwitcher
        floors={floors}
        activeFloorId="f1"
        onSelectFloor={vi.fn()}
        onAddFloor={onAddFloor}
      />,
    )

    await user.click(screen.getByRole('button', { name: /add floor/i }))

    expect(onAddFloor).toHaveBeenCalledTimes(1)
  })

  it('adds an upper floor above the ground with the default ordinal name', async () => {
    const onAddFloor = vi.fn()
    const user = userEvent.setup()

    render(
      <FloorSwitcher
        floors={groundOnly}
        activeFloorId="ground"
        onSelectFloor={vi.fn()}
        onAddFloor={onAddFloor}
      />,
    )

    await user.click(screen.getByRole('button', { name: /add floor/i }))

    expect(onAddFloor).toHaveBeenCalledWith({ name: '2nd Floor', elevation: 2688 })
  })

  it('adds a basement below the ground with a negative elevation', async () => {
    const onAddFloor = vi.fn()
    const user = userEvent.setup()

    render(
      <FloorSwitcher
        floors={groundOnly}
        activeFloorId="ground"
        onSelectFloor={vi.fn()}
        onAddFloor={onAddFloor}
      />,
    )

    await user.click(screen.getByRole('button', { name: /add basement/i }))

    expect(onAddFloor).toHaveBeenCalledWith({ name: 'Basement', elevation: -2688 })
  })

  it('renames the active floor inline and reports the committed name', async () => {
    const onRenameFloor = vi.fn()
    const user = userEvent.setup()

    render(
      <FloorSwitcher
        floors={floors.slice(0, 1)}
        activeFloorId="f1"
        onSelectFloor={vi.fn()}
        onAddFloor={vi.fn()}
        onRenameFloor={onRenameFloor}
      />,
    )

    await user.click(screen.getByRole('button', { name: /rename floor/i }))
    const input = screen.getByRole('textbox', { name: /floor name/i })
    expect(input).toHaveValue('Ground')

    await user.clear(input)
    await user.type(input, 'Cellar{Enter}')

    expect(onRenameFloor).toHaveBeenCalledWith('f1', 'Cellar')
  })
})

async function startRenameUnderStrictMode() {
  const onRenameFloor = vi.fn()
  const user = userEvent.setup()
  const switcher = (activeFloorId: string) => (
    <StrictMode>
      <FloorSwitcher
        floors={floors}
        activeFloorId={activeFloorId}
        onSelectFloor={vi.fn()}
        onAddFloor={vi.fn()}
        onRenameFloor={onRenameFloor}
      />
    </StrictMode>
  )
  const { rerender } = render(switcher('f1'))
  await user.click(screen.getByRole('button', { name: /rename floor/i }))
  const input = screen.getByRole('textbox', { name: /floor name/i })
  await user.clear(input)
  await user.type(input, 'Cellar')
  const activate = (id: string) => rerender(switcher(id))
  return { user, input, activate, onRenameFloor }
}

describe('FloorSwitcher end of a rename', () => {
  it('reports the typed name once, for the floor of the rename, when the active floor changes', async () => {
    const { input, activate, onRenameFloor } = await startRenameUnderStrictMode()

    activate('f2')

    expect(onRenameFloor.mock.calls).toEqual([['f1', 'Cellar']])
    expect(input).not.toBeInTheDocument()
  })

  it('reports the typed name once with Save name', async () => {
    const { user, input, onRenameFloor } = await startRenameUnderStrictMode()

    await user.click(screen.getByRole('button', { name: /save name/i }))

    expect(onRenameFloor.mock.calls).toEqual([['f1', 'Cellar']])
    expect(input).not.toBeInTheDocument()
  })

  it('reports no name after Escape, also when the active floor changes later', async () => {
    const { user, input, activate, onRenameFloor } = await startRenameUnderStrictMode()

    await user.keyboard('{Escape}')
    expect(input).not.toBeInTheDocument()
    activate('f2')

    expect(onRenameFloor).not.toHaveBeenCalled()
  })
})
