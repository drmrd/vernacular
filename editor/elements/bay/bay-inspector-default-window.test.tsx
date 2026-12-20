import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { southBay } from '../../../core/bay/bay-house-test-support'
import { SAMPLE_GLAZING, SAMPLE_WINDOW, sampleBoxBay } from '../../../core/bay/bay-test-support'
import {
  bayWithWindowsOfEachKind,
  facetsWithFront,
  FRONT_WINDOW,
} from './bay-facet-windows-test-support'
import { enter, renderBayInspector, storedBay } from './bay-inspector-test-support'

afterEach(cleanup)

const CASEMENT_GLAZING = { type: 'casement-window', height: 1200, sillHeight: 300, jamb: 150 }

describe('the default window of a bay inspector', () => {
  it('shows the type, the height, the sill height, and the jamb of the default window', () => {
    renderBayInspector()

    expect(screen.getByLabelText('Default window type')).toHaveValue('double-hung-window')
    expect(screen.getByLabelText('Default window height')).toHaveValue('1.5')
    expect(screen.getByLabelText('Default sill height')).toHaveValue('0.6')
    expect(screen.getByLabelText('Default jamb')).toHaveValue('0.15')
  })

  it.each([
    { what: 'height', label: 'Default window height', entry: '1200 mm', changed: { height: 1200 } },
    {
      what: 'sill height',
      label: 'Default sill height',
      entry: '300 mm',
      changed: { sillHeight: 300 },
    },
    { what: 'jamb', label: 'Default jamb', entry: '200 mm', changed: { jamb: 200 } },
  ])('stores a typed $what and leaves the windows of the facets as they are', async (typed) => {
    const { session } = renderBayInspector()

    await enter(typed.label, typed.entry)

    expect(storedBay(session)).toEqual(
      southBay({ glazing: { ...SAMPLE_GLAZING, ...typed.changed } }),
    )
  })

  it('stores the type chosen for the default window and leaves the windows of the facets as they are', async () => {
    const { session } = renderBayInspector()

    await userEvent
      .setup()
      .selectOptions(screen.getByLabelText('Default window type'), 'casement-window')

    expect(storedBay(session)).toEqual(
      southBay({ glazing: { ...SAMPLE_GLAZING, type: 'casement-window' } }),
    )
  })

  it('applies the default window to every facet as one undo step', async () => {
    const mixed = southBay({
      glazing: CASEMENT_GLAZING,
      facets: [
        {},
        { window: { ...SAMPLE_WINDOW, width: 600, offset: 40 } },
        { window: { ...SAMPLE_WINDOW, height: 900 } },
      ],
    })
    const { session } = renderBayInspector(mixed)

    await userEvent.setup().click(screen.getByRole('button', { name: 'Apply to all facets' }))

    const window = { type: 'casement-window', height: 1200, sillHeight: 300 }
    expect(storedBay(session)).toEqual({
      ...mixed,
      facets: [{ window }, { window }, { window }],
    })
    act(() => session.undo())
    expect(storedBay(session)).toEqual(mixed)
  })
})

describe('the window of a facet in a bay inspector that also sets the default window', () => {
  it('stores a window height typed for the picked facet and leaves the default window as it is', async () => {
    const bay = bayWithWindowsOfEachKind()
    const { session } = renderBayInspector(bay)
    await userEvent.setup().selectOptions(screen.getByLabelText('Facet'), 'Front')

    await enter('Window height', '1200 mm')

    expect(storedBay(session)).toEqual({
      ...bay,
      facets: facetsWithFront({ window: { ...FRONT_WINDOW, height: 1200 } }),
    })
  })
})

describe('the head height of a bay inspector', () => {
  it('shows an empty field for a bay that is open to the ceiling', () => {
    renderBayInspector()

    expect(screen.getByLabelText('Head height')).toHaveValue('')
  })

  it('stores a typed head height', async () => {
    const { session } = renderBayInspector()

    await enter('Head height', '2100 mm')

    expect(storedBay(session)).toEqual(southBay({ headHeight: 2100 }))
  })

  it('opens the bay to the ceiling again when the field is emptied', async () => {
    const { session } = renderBayInspector(southBay({ headHeight: 2100 }))

    await enter('Head height', '')

    expect(storedBay(session)).toEqual(southBay())
  })
})

describe('the type of a bay inspector', () => {
  it('converts a canted bay to a box bay, which keeps its place, size, and windows', async () => {
    const { session } = renderBayInspector()

    await userEvent.setup().selectOptions(screen.getByLabelText('Type'), 'Box bay')

    const box = southBay({ type: 'box-bay' })
    delete box.sideAngle
    expect(storedBay(session)).toEqual(box)
  })

  it('converts a box bay to a canted bay at the angle of the type', async () => {
    const box = sampleBoxBay({ side: 'negative' })
    const { session } = renderBayInspector(box)

    await userEvent.setup().selectOptions(screen.getByLabelText('Type'), 'Canted bay')

    expect(storedBay(session)).toEqual({ ...box, type: 'canted-bay', sideAngle: 45 })
  })
})
