import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SAMPLE_WINDOW } from '../../../core/bay/bay-test-support'
import {
  bayWithWindowsOfEachKind,
  facetsWithFront,
  FRONT_WINDOW,
} from './bay-facet-windows-test-support'
import { enter, renderBayInspector, storedBay } from './bay-inspector-test-support'

afterEach(cleanup)

async function pickFacet(name: string): Promise<void> {
  await userEvent.setup().selectOptions(screen.getByLabelText('Facet'), name)
}

describe('the window fields of a bay inspector', () => {
  it('lists the facets in the picker by the names of the size fields', () => {
    renderBayInspector(bayWithWindowsOfEachKind())

    const names = within(screen.getByLabelText('Facet'))
      .getAllByRole('option')
      .map((option) => option.textContent)
    expect(names).toEqual(['Left side', 'Front', 'Right side'])
  })

  it('does not offer a window type that projects from the wall, such as a garden window', async () => {
    renderBayInspector(bayWithWindowsOfEachKind())

    await pickFacet('Front')

    const labels = within(screen.getByLabelText('Window type'))
      .getAllByRole('option')
      .map((option) => option.textContent)
    expect(labels).toContain('Double Hung Window')
    expect(labels).not.toContain('Garden Window')
  })

  it('shows the window of the picked facet with its position from the left end of the facet face', async () => {
    renderBayInspector(bayWithWindowsOfEachKind())

    await pickFacet('Front')

    expect(screen.getByLabelText('Window')).toBeChecked()
    expect(screen.getByLabelText('Window type')).toHaveValue('double-hung-window')
    expect(screen.getByLabelText('Window width')).toHaveValue('0.6')
    expect(screen.getByLabelText('Window height')).toHaveValue('1.5')
    expect(screen.getByLabelText('Sill height')).toHaveValue('0.6')
    // The front is 1262 mm long at the outer face, so a centered window of 600 mm starts 331 mm in.
    expect(screen.getByLabelText('Window position')).toHaveValue('0.331')
  })

  it('shows an empty width for a window that fills its facet', async () => {
    renderBayInspector(bayWithWindowsOfEachKind())

    await pickFacet('Right side')

    expect(screen.getByLabelText('Window')).toBeChecked()
    expect(screen.getByLabelText('Window width')).toHaveValue('')
  })

  it('shows a blank facet with the window switch off', async () => {
    renderBayInspector(bayWithWindowsOfEachKind())

    await pickFacet('Left side')

    expect(screen.getByLabelText('Window')).not.toBeChecked()
  })

  it.each([
    { what: 'height', label: 'Window height', entry: '1200 mm', changed: { height: 1200 } },
    { what: 'sill height', label: 'Sill height', entry: '300 mm', changed: { sillHeight: 300 } },
    { what: 'width', label: 'Window width', entry: '700 mm', changed: { width: 700 } },
  ])('stores a typed $what for the picked facet only', async (typed) => {
    const { session } = renderBayInspector(bayWithWindowsOfEachKind())
    await pickFacet('Front')

    await enter(typed.label, typed.entry)

    expect(storedBay(session)?.facets).toEqual(
      facetsWithFront({ window: { ...FRONT_WINDOW, ...typed.changed } }),
    )
  })

  it('lets the window fill the facet again when its width is emptied', async () => {
    const { session } = renderBayInspector(bayWithWindowsOfEachKind())
    await pickFacet('Front')

    await enter('Window width', '')

    expect(storedBay(session)?.facets).toEqual(facetsWithFront({ window: { ...SAMPLE_WINDOW } }))
  })

  it('lets a window with an offset fill the facet again when its width is emptied', async () => {
    const offsetFront = { window: { ...FRONT_WINDOW, offset: 50 } }
    const { session } = renderBayInspector(
      bayWithWindowsOfEachKind({ facets: facetsWithFront(offsetFront) }),
    )
    await pickFacet('Front')

    await enter('Window width', '')

    expect(storedBay(session)?.facets).toEqual(facetsWithFront({ window: { ...SAMPLE_WINDOW } }))
  })

  it('stores the window type chosen for the picked facet', async () => {
    const { session } = renderBayInspector(bayWithWindowsOfEachKind())
    await pickFacet('Front')

    await userEvent.setup().selectOptions(screen.getByLabelText('Window type'), 'casement-window')

    expect(storedBay(session)?.facets).toEqual(
      facetsWithFront({ window: { ...FRONT_WINDOW, type: 'casement-window' } }),
    )
  })

  it('removes the window of the picked facet when its switch is turned off', async () => {
    const { session } = renderBayInspector(bayWithWindowsOfEachKind())
    await pickFacet('Front')

    await userEvent.setup().click(screen.getByLabelText('Window'))

    expect(storedBay(session)?.facets).toEqual(facetsWithFront({}))
  })

  it('gives a blank facet the default window of the bay when its switch is turned on', async () => {
    const { session } = renderBayInspector(bayWithWindowsOfEachKind())
    await pickFacet('Left side')

    await userEvent.setup().click(screen.getByLabelText('Window'))

    expect(storedBay(session)?.facets).toEqual([
      { window: { ...SAMPLE_WINDOW } },
      { window: { ...FRONT_WINDOW } },
      { window: { ...SAMPLE_WINDOW } },
    ])
  })

  // The offset is stored from the middle of the facet toward the end of the host wall. The left end
  // of the facet is the end nearer the wall end for a bay on the negative side, and the end nearer
  // the wall start for a bay on the positive side, so the same position stores opposite offsets.
  it.each([
    { side: 'negative', offset: -68.93 },
    { side: 'positive', offset: 68.93 },
  ] as const)(
    'stores a position typed from the left end of the front as an offset for a bay on the $side side',
    async ({ side, offset }) => {
      const { session } = renderBayInspector(bayWithWindowsOfEachKind({ side }))
      await pickFacet('Front')

      await enter('Window position', '400 mm')

      expect(storedBay(session)?.facets).toEqual(
        facetsWithFront({ window: { ...FRONT_WINDOW, offset: expect.closeTo(offset, 1) } }),
      )
    },
  )
})
