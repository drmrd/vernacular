import { describe, it, expect, afterEach } from 'vitest'
import { act, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  ROOF_KIND_ID,
  solidTreatment,
  surfaceKey,
  type GutterLiner,
  type Project,
  type Roof,
  type RoofGutter,
} from '../../../core'
import { distinctSwatches } from '../chimney/chimney-inspector-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { roofEditor } from './roof-editor'
import {
  GABLE_ENDS,
  TERNE_GUTTER,
  gutterGroup,
  onEverySide,
  roofWithGutters,
  storedGutters,
} from './roof-gutter-inspector-test-support'
import { UPPER_FLOOR_ID, projectWithRoof } from './roof-inspector-two-plane-test-support'

afterEach(cleanup)

const LINER_NAMES = ['Copper', 'Terne (tin)', 'Lead', 'EPDM rubber', 'Roofing felt', 'Asphalt']
const EPDM_GUTTER: RoofGutter = { ...TERNE_GUTTER, liner: 'epdm' }
// A liner that only a file from elsewhere can hold, so the type does not list it.
const ZINC_GUTTER: RoofGutter = { ...TERNE_GUTTER, liner: 'zinc' as GutterLiner }

function renderRoof(roof: Roof, paint: Project['paint'] = {}) {
  return renderElementInspector(roofEditor, {
    project: { ...projectWithRoof(roof), paint },
    element: { kind: ROOF_KIND_ID, id: roof.id },
    activeFloorId: UPPER_FLOOR_ID,
  })
}

const linerSelect = () => within(gutterGroup()).getByRole('combobox', { name: 'Liner' })

const chooseLiner = (name: string) => userEvent.setup().selectOptions(linerSelect(), name)

describe('Roof inspector "Liner"', () => {
  it('lists the six liners in the order of the registry', () => {
    renderRoof(roofWithGutters(onEverySide(TERNE_GUTTER)))

    const options = within(linerSelect()).getAllByRole('option')

    expect(options.map((option) => option.textContent)).toEqual(LINER_NAMES)
  })

  it.each([
    { gutter: TERNE_GUTTER, name: 'Terne (tin)' },
    { gutter: EPDM_GUTTER, name: 'EPDM rubber' },
  ])('shows $name when that lines every gutter of the roof', ({ gutter, name }) => {
    renderRoof(roofWithGutters({ south: gutter, east: gutter }))

    expect(linerSelect()).toHaveDisplayValue(name)
  })

  it('changes only the liner, on every edge with a gutter and no other, in one undo step', async () => {
    const roof = roofWithGutters({ south: TERNE_GUTTER, north: TERNE_GUTTER }, GABLE_ENDS)
    const { session } = renderRoof(roof)
    const before = storedGutters(session.getProject())
    const relined: RoofGutter = { ...TERNE_GUTTER, liner: 'copper' }

    await chooseLiner('Copper')

    expect(storedGutters(session.getProject())).toStrictEqual({ south: relined, north: relined })
    expect(linerSelect()).toHaveDisplayValue('Copper')
    act(() => session.undo())
    expect(storedGutters(session.getProject())).toStrictEqual(before)
    expect(session.canUndo()).toBe(false)
  })

  it('leaves a saved finish of the gutter lining in place', async () => {
    const roof = roofWithGutters(onEverySide(TERNE_GUTTER))
    const key = surfaceKey({ kind: 'roof-gutter', roofId: roof.id })
    const paint = { [key]: solidTreatment(distinctSwatches()[0].color, 'matte') }
    const { session } = renderRoof(roof, paint)

    await chooseLiner('Lead')

    expect(storedGutters(session.getProject())['south']?.liner).toBe('lead')
    expect(session.getProject().paint).toEqual(paint)
    act(() => session.undo())
    expect(session.canUndo()).toBe(false)
  })

  it('shows a stored liner that it does not hold after the six and stores nothing', () => {
    const gutters = onEverySide(ZINC_GUTTER)
    const { session } = renderRoof(roofWithGutters(gutters))

    const options = within(linerSelect()).getAllByRole('option')

    expect(linerSelect()).toHaveValue('zinc')
    expect(linerSelect()).toHaveDisplayValue('Unknown (zinc)')
    expect(options.map((option) => option.textContent)).toEqual([...LINER_NAMES, 'Unknown (zinc)'])
    expect(storedGutters(session.getProject())).toStrictEqual(gutters)
    expect(session.canUndo()).toBe(false)
  })

  it('takes the first liner of the list in one step in place of an unknown one', async () => {
    const gutters = onEverySide(ZINC_GUTTER)
    const { session } = renderRoof(roofWithGutters(gutters))
    expect(linerSelect()).not.toHaveDisplayValue('Copper')

    await chooseLiner('Copper')

    const relined = onEverySide({ ...TERNE_GUTTER, liner: 'copper' })
    expect(storedGutters(session.getProject())).toStrictEqual(relined)
    expect(within(linerSelect()).queryByRole('option', { name: /^Unknown \(/ })).toBeNull()
    act(() => session.undo())
    expect(storedGutters(session.getProject())).toStrictEqual(gutters)
    expect(session.canUndo()).toBe(false)
  })

  it('goes away with the last gutter of the roof', async () => {
    renderRoof(roofWithGutters(onEverySide(TERNE_GUTTER)))
    expect(linerSelect()).toBeInTheDocument()

    await userEvent
      .setup()
      .click(screen.getByRole('checkbox', { name: 'Box gutters on all eaves' }))

    expect(screen.queryByRole('combobox', { name: 'Liner' })).not.toBeInTheDocument()
  })
})
