import { describe, it, expect, afterEach, vi } from 'vitest'
import { act, render, screen, fireEvent, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createSnapPreferencesStore } from './snap-preferences-store'
import { SnapPreferencesProvider } from './snap-preferences-provider'
import { TOGGLABLE_SNAP_KINDS } from './snap-preferences'
import { SnapPanel } from './snap-panel'

afterEach(cleanup)

function renderPanel() {
  const store = createSnapPreferencesStore()
  render(
    <SnapPreferencesProvider store={store}>
      <SnapPanel />
    </SnapPreferencesProvider>,
  )
  return store
}

const STORED_RADIUS = 12
const SMALLEST_RADIUS = 1

/** The panel on a stored catch radius, with a count of the writes that follow. */
function renderRadiusField(radius = STORED_RADIUS) {
  const store = renderPanel()
  act(() => store.setPixelRadius(radius))
  const written = vi.fn()
  store.subscribe(written)
  const input = screen.getByLabelText('Catch radius')
  const user = userEvent.setup()
  const retype = async (text: string) => {
    await user.clear(input)
    await user.type(input, text)
  }
  const stored = () => store.getPreferences().pixelRadius
  return { store, written, input, user, retype, stored }
}

describe('SnapPanel', () => {
  it('shows the master toggle and a checkbox for each running kind', () => {
    renderPanel()
    expect(screen.getByRole('checkbox', { name: 'Snapping' })).toBeChecked()
    expect(screen.getAllByRole('checkbox')).toHaveLength(TOGGLABLE_SNAP_KINDS.length + 1)
  })

  it('toggles a kind when its checkbox is clicked', () => {
    const store = renderPanel()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Grid' }))
    expect(store.getPreferences().kinds.grid).toBe(false)
  })

  it('turns snapping off when the master toggle is cleared', () => {
    const store = renderPanel()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Snapping' }))
    expect(store.getPreferences().enabled).toBe(false)
  })

  it('updates the catch radius from the number input', async () => {
    const field = renderRadiusField()
    await field.retype('20{Enter}')
    expect(field.stored()).toBe(20)
  })

  it('offers an underlay-corners checkbox that is unchecked by default', () => {
    renderPanel()
    expect(screen.getByRole('checkbox', { name: 'Underlay corners' })).not.toBeChecked()
  })

  it('describes underlay-corner snapping with a tooltip on the control', () => {
    renderPanel()
    const control = screen.getByRole('checkbox', { name: 'Underlay corners' })
    const tooltip = control.closest('[title]')
    expect(tooltip).not.toBeNull()
    expect(tooltip?.getAttribute('title')).toMatch(/underlay|corner/i)
  })
})

describe('the catch radius while it is typed', () => {
  it('can be emptied and typed anew, and is stored only at Enter', async () => {
    const field = renderRadiusField()

    await field.user.clear(field.input)
    expect(field.input).toHaveValue(null)
    await field.user.type(field.input, '2')
    expect(field.input).toHaveValue(2)
    await field.user.type(field.input, '0')
    expect(field.input).toHaveValue(20)
    expect(field.stored()).toBe(STORED_RADIUS)
    await field.user.keyboard('{Enter}')

    expect(field.stored()).toBe(20)
    expect(field.input).toHaveValue(20)
  })

  it('is stored once when the field is left', async () => {
    const field = renderRadiusField()

    await field.retype('20')
    await field.user.tab()

    expect(field.stored()).toBe(20)
    expect(field.written).toHaveBeenCalledTimes(1)
  })

  it('goes back to the stored number when an emptied field is left', async () => {
    const field = renderRadiusField()

    await field.user.clear(field.input)
    await field.user.tab()

    expect(field.input).toHaveValue(STORED_RADIUS)
    expect(field.stored()).toBe(STORED_RADIUS)
  })

  it('is given up at Escape, and leaving the field then stores nothing', async () => {
    const field = renderRadiusField()

    await field.retype('20{Escape}')
    expect(field.input).toHaveValue(STORED_RADIUS)
    await field.user.tab()

    expect(field.written).not.toHaveBeenCalled()
    expect(field.stored()).toBe(STORED_RADIUS)
  })
})

describe('the catch radius once it is entered', () => {
  it.each([
    { text: '0', radius: STORED_RADIUS },
    { text: '-3', radius: STORED_RADIUS },
    { text: '0', radius: SMALLEST_RADIUS },
  ])('shows the smallest radius for $text typed over $radius', async ({ text, radius }) => {
    const field = renderRadiusField(radius)

    await field.retype(`${text}{Enter}`)

    expect(field.stored()).toBe(SMALLEST_RADIUS)
    expect(field.input).toHaveValue(SMALLEST_RADIUS)
  })

  it.each(['{Enter}', '{Tab}'])('stores a step of the number field at %s', async (key) => {
    const field = renderRadiusField()
    await field.user.click(field.input)

    // jsdom does not step a number field, so this is the change that an arrow key makes.
    fireEvent.change(field.input, { target: { value: '13' } })
    expect(field.stored()).toBe(STORED_RADIUS)
    await field.user.keyboard(key)

    expect(field.stored()).toBe(13)
  })

  it('shows a radius that was changed elsewhere', () => {
    const field = renderRadiusField()

    act(() => field.store.setPixelRadius(30))

    expect(field.input).toHaveValue(30)
  })
})
