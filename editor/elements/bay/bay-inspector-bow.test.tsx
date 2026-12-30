import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BOW_WINDOW, sampleBowBay } from '../../../core/bay/bay-test-support'
import { enter, LOCK_NAME, renderBayInspector, storedBay } from './bay-inspector-test-support'

afterEach(cleanup)

const FACETS = 5
const NEGATIVE_SIDE_BOW = sampleBowBay({ side: 'negative', segments: FACETS })

function pickerOptions(): HTMLElement[] {
  return within(screen.getByLabelText('Facet')).getAllByRole('option')
}

describe('the inspector of a bow', () => {
  it('names its type and shows its depth and width', () => {
    renderBayInspector(NEGATIVE_SIDE_BOW)

    expect(screen.getByLabelText('Type')).toHaveDisplayValue('Bow window')
    expect(screen.getByLabelText('Depth')).toBeInTheDocument()
    expect(screen.getByLabelText('Width')).toBeInTheDocument()
  })

  it('shows no side angles, no lock of the sides, and no length for either side', () => {
    renderBayInspector(NEGATIVE_SIDE_BOW)

    expect(screen.queryByLabelText('Left side angle')).toBeNull()
    expect(screen.queryByLabelText('Right side angle')).toBeNull()
    expect(screen.queryByRole('button', { name: LOCK_NAME })).toBeNull()
    expect(screen.queryByText(/as seen from inside the room/)).toBeNull()
    expect(screen.queryByLabelText('Left side')).toBeNull()
    expect(screen.queryByLabelText('Right side')).toBeNull()
  })

  it('has one entry in the facet picker for each facet, each with a name of its own', () => {
    renderBayInspector(NEGATIVE_SIDE_BOW)

    const names = pickerOptions().map((option) => option.textContent ?? '')

    expect(names).toHaveLength(FACETS)
    expect(new Set(names).size).toBe(FACETS)
    expect(names.every((name) => name !== '')).toBe(true)
  })

  it.each([
    { side: 'positive', first: 0, last: FACETS - 1 },
    { side: 'negative', first: FACETS - 1, last: 0 },
  ] as const)(
    'puts the facet at the left of the room first in the picker when the bow projects to the $side side',
    async ({ side, first, last }) => {
      const { session } = renderBayInspector(sampleBowBay({ side, segments: FACETS }))
      const user = userEvent.setup()

      await user.selectOptions(screen.getByLabelText('Facet'), pickerOptions()[0] as HTMLElement)
      await enter('Window height', '1200 mm')
      await user.selectOptions(
        screen.getByLabelText('Facet'),
        pickerOptions()[FACETS - 1] as HTMLElement,
      )
      await enter('Window height', '1100 mm')

      const heights = storedBay(session)?.facets?.map((facet) => facet.window?.height)
      expect(heights?.[first]).toBe(1200)
      expect(heights?.[last]).toBe(1100)
      expect(heights?.filter((height) => height === BOW_WINDOW.height)).toHaveLength(FACETS - 2)
    },
  )
})

const FIELD_ORDER = ['Type', 'Depth', 'Facet length', 'Width', 'Number of facets']
const COUNT_OPTIONS = ['3', '4', '5', '6', '7', '8', '9']

describe('the fields of the inspector of a bow', () => {
  it('shows the type, the depth, the facet length, the width, and the number of facets in that order', () => {
    renderBayInspector(NEGATIVE_SIDE_BOW)

    const fields = FIELD_ORDER.map((label) => screen.getByLabelText(label))
    fields.slice(1).forEach((field, index) => {
      const before = fields[index] as HTMLElement
      expect(before.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })
  })

  it('names the entries of the facet picker "Facet 1" to "Facet 5", counted from the left of the room', () => {
    renderBayInspector(NEGATIVE_SIDE_BOW)

    expect(pickerOptions().map((option) => option.textContent)).toEqual([
      'Facet 1',
      'Facet 2',
      'Facet 3',
      'Facet 4',
      'Facet 5',
    ])
  })

  it('shows the number of facets in a select of 3 to 9, at 5 for the sample bow', () => {
    renderBayInspector(NEGATIVE_SIDE_BOW)

    const field = screen.getByLabelText('Number of facets')
    expect(field).toHaveDisplayValue('5')
    expect(
      within(field)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(COUNT_OPTIONS)
  })

  it('shows the default number of facets of the type in a bow that stores no count', () => {
    const { segments, ...withoutCount } = NEGATIVE_SIDE_BOW
    void segments

    renderBayInspector(withoutCount)

    expect(screen.getByLabelText('Number of facets')).toHaveDisplayValue('5')
  })

  it('stores the number of facets that is chosen, as one undo step', async () => {
    const { session } = renderBayInspector(NEGATIVE_SIDE_BOW)

    await userEvent.setup().selectOptions(screen.getByLabelText('Number of facets'), '7')

    expect(storedBay(session)).toMatchObject({ segments: 7 })
    expect(storedBay(session)?.facets).toHaveLength(7)
    act(() => session.undo())
    expect(storedBay(session)).toEqual(NEGATIVE_SIDE_BOW)
    expect(session.canUndo()).toBe(false)
  })

  it('shows a stored number of facets that the list leaves out, and offers it no longer after another is chosen', async () => {
    const { session } = renderBayInspector(sampleBowBay({ segments: 12 }))
    const field = screen.getByLabelText('Number of facets')

    expect(field).toHaveDisplayValue('12')
    expect(within(field).getAllByRole('option').at(-1)).toHaveTextContent('12')
    expect(session.canUndo()).toBe(false)

    await userEvent.setup().selectOptions(field, '3')

    expect(storedBay(session)).toMatchObject({ segments: 3 })
    expect(within(field).queryByRole('option', { name: '12' })).toBeNull()
  })

  it('shows the one facet length in a field that can be read and focused but not typed into', async () => {
    const { session } = renderBayInspector(NEGATIVE_SIDE_BOW)
    const field = screen.getByLabelText('Facet length')

    expect(field).toHaveAttribute('readonly')
    expect(field).not.toBeDisabled()
    expect(field).toHaveValue('0.544')

    await userEvent.setup().type(field, '9{Enter}')

    expect(field).toHaveValue('0.544')
    expect(storedBay(session)).toEqual(NEGATIVE_SIDE_BOW)
    expect(session.canUndo()).toBe(false)
  })

  it('applies the default window to every facet of the bow as one undo step', async () => {
    const mixed = sampleBowBay({
      facets: [{}, { window: { ...BOW_WINDOW, width: 200, offset: 10 } }, {}, {}, {}],
    })
    const { session } = renderBayInspector(mixed)

    await userEvent.setup().click(screen.getByRole('button', { name: 'Apply to all facets' }))

    expect(storedBay(session)?.facets).toEqual(
      Array.from({ length: FACETS }, () => ({ window: { ...BOW_WINDOW } })),
    )
    act(() => session.undo())
    expect(storedBay(session)).toEqual(mixed)
  })
})
