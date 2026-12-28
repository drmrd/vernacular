import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import type { Bay } from '../../../core'
import { southBay } from '../../../core/bay/bay-house-test-support'
import { SAMPLE_GLAZING, SAMPLE_WINDOW } from '../../../core/bay/bay-test-support'
import { renderBayInspector, storedBay } from './bay-inspector-test-support'

afterEach(cleanup)

const UNKNOWN_TYPE = 'window-from-another-plugin'

/** The sample bay with a window of the type in its front facet. */
function frontWindowOfType(type: string): Bay {
  const plain = { window: { ...SAMPLE_WINDOW } }
  return southBay({ facets: [plain, { window: { ...SAMPLE_WINDOW, type } }, plain] })
}

const optionsOf = (list: HTMLElement) => within(list).getAllByRole<HTMLOptionElement>('option')

async function showList(label: string, bay: Bay) {
  const { session } = renderBayInspector(bay)
  await userEvent.setup().selectOptions(screen.getByLabelText('Facet'), 'Front')
  return { session, list: screen.getByLabelText(label) }
}

const WINDOW_LISTS = [
  {
    label: 'Window type',
    unknown: frontWindowOfType(UNKNOWN_TYPE),
    storedType: (bay: Bay | undefined) => bay?.facets?.[1]?.window?.type,
  },
  {
    label: 'Default window type',
    unknown: southBay({ glazing: { ...SAMPLE_GLAZING, type: UNKNOWN_TYPE } }),
    storedType: (bay: Bay | undefined) => bay?.glazing?.type,
  },
]

describe.each(WINDOW_LISTS)('the "$label" list of a bay', ({ label, unknown, storedType }) => {
  it('shows a stored type that the registry does not hold and stores nothing', async () => {
    const { session, list } = await showList(label, unknown)

    expect(list).toHaveValue(UNKNOWN_TYPE)
    expect(list).toHaveDisplayValue(`Unknown (${UNKNOWN_TYPE})`)
    expect(optionsOf(list).at(-1)).toHaveTextContent(`Unknown (${UNKNOWN_TYPE})`)
    expect(storedBay(session)).toEqual(unknown)
    expect(session.canUndo()).toBe(false)
  })

  it('stores the first type picked from the list as one change and drops the unknown one', async () => {
    const { session, list } = await showList(label, unknown)
    const first = optionsOf(list)[0]!

    expect(first.selected).toBe(false)

    await userEvent.setup().selectOptions(list, first)

    expect(storedType(storedBay(session))).toBe(first.value)
    expect(within(list).queryByRole('option', { name: /^Unknown \(/ })).not.toBeInTheDocument()
    act(() => session.undo())
    expect(storedBay(session)).toEqual(unknown)
    expect(session.canUndo()).toBe(false)
  })

  it('adds no option for a type that it offers', async () => {
    const { list } = await showList(label, southBay())

    const names = optionsOf(list).map((option) => option.textContent)
    expect(list).toHaveDisplayValue('Double Hung Window')
    expect(names).toEqual([...new Set(names)])
    expect(within(list).queryByRole('option', { name: /^Unknown \(/ })).not.toBeInTheDocument()
  })
})

describe('the "Window type" list of a facet whose window type has no place on a facet', () => {
  it('shows the name of the stored type and stores nothing', async () => {
    const { session, list } = await showList('Window type', frontWindowOfType('garden-window'))

    expect(list).toHaveValue('garden-window')
    expect(list).toHaveDisplayValue('Garden Window')
    expect(optionsOf(list).at(-1)).toHaveTextContent('Garden Window')
    expect(session.canUndo()).toBe(false)
  })
})
