import { describe, it, expect, afterEach, vi } from 'vitest'
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { EditorSession } from '../../../bridge'
import type { Porch, PorchSteps } from '../../../core'
import {
  porchWithAMasonryAndAPlainFlight,
  porchWithFlightsOnTwoSides,
  samplePorch,
} from '../../../core/porch/porch-samples-test-support'
import {
  GRADE_WITH_RISERS_MM,
  enterLength,
  renderPorch,
  storedPorch,
} from './porch-inspector-test-support'

afterEach(cleanup)

const THE_REGISTRY = [
  ['wood', 'Wood'],
  ['masonry', 'Masonry'],
  ['stone', 'Stone'],
]
const UNKNOWN_OPTION = 'Unknown material (invented-material)'
const UNKNOWN_DESCRIPTION = 'Drawn as wood'
const UNKNOWN_AND_THE_REGISTRY = [['invented-material', UNKNOWN_OPTION], ...THE_REGISTRY]
const NEW_DECK_DROP_MM = 600
const NEW_FLIGHT_WIDTH_MM = 1500

function deckSelect(): HTMLElement {
  return screen.getByRole('combobox', { name: 'Deck material' })
}

function flightGroup(name: string): HTMLElement {
  return within(screen.getByRole('group', { name: 'Steps' })).getByRole('group', { name })
}

function flightSelect(name: string): HTMLElement {
  return within(flightGroup(name)).getByRole('combobox', { name: 'Material' })
}

/** The value and the text of each option of the select, in the order listed. */
function optionsOf(select: HTMLElement) {
  return within(select)
    .getAllByRole<HTMLOptionElement>('option')
    .map((option) => [option.value, option.textContent])
}

async function choose(select: HTMLElement, name: string) {
  await userEvent.setup().selectOptions(select, name)
}

/** What a browser sends when the arrow keys move a focused select to another option. */
function chooseWithTheKeyboard(select: HTMLElement, id: string) {
  act(() => select.focus())
  fireEvent.change(select, { target: { value: id } })
}

function renderWithDispatchSpy(porch: Porch) {
  const dispatch = vi.fn<EditorSession['dispatch']>()
  renderPorch(porch, { gradeElevation: GRADE_WITH_RISERS_MM }, dispatch)
  return dispatch
}

function withEastFlightOf(porch: Porch, material: string): Porch {
  return {
    ...porch,
    steps: porch.steps.map((flight) =>
      flight.edgeId === 'east' ? { ...flight, material } : flight,
    ),
  }
}

/** The sample porch with flights on two sides, the east one of a material the registry lacks. */
const porchWithAnUnknownEastFlight = () =>
  withEastFlightOf(porchWithFlightsOnTwoSides(), 'invented-material')

describe('Porch inspector "Deck material"', () => {
  it.each<[string, Partial<Porch>, string]>([
    ['with no deck material', {}, 'Wood'],
    ['that stores wood', { deckMaterial: 'wood' }, 'Wood'],
    ['that stores masonry', { deckMaterial: 'masonry' }, 'Masonry'],
    ['that stores stone', { deckMaterial: 'stone' }, 'Stone'],
  ])(
    'lists Wood, Masonry, and Stone and shows the material of a porch %s',
    (_case, stored, shown) => {
      renderPorch(samplePorch(stored))

      expect(deckSelect()).toHaveDisplayValue(shown)
      expect(optionsOf(deckSelect())).toStrictEqual(THE_REGISTRY)
      expect(deckSelect()).not.toHaveAccessibleDescription()
    },
  )

  it('stores a chosen "Masonry" beside every other parameter, in one undo step', async () => {
    const { session } = renderPorch(samplePorch())

    await choose(deckSelect(), 'Masonry')

    expect(storedPorch(session)).toStrictEqual(samplePorch({ deckMaterial: 'masonry' }))
    act(() => session.undo())
    expect(storedPorch(session)).toStrictEqual(samplePorch())
    expect(session.canUndo()).toBe(false)
  })

  it('stores wood when "Wood" is chosen on a masonry deck', async () => {
    const { session } = renderPorch(samplePorch({ deckMaterial: 'masonry' }))

    await choose(deckSelect(), 'Wood')

    expect(storedPorch(session)?.deckMaterial).toBe('wood')
  })

  it('names an unknown stored material, describes it as drawn as wood, and writes nothing', () => {
    const dispatch = renderWithDispatchSpy(samplePorch({ deckMaterial: 'invented-material' }))

    expect(optionsOf(deckSelect())).toStrictEqual(UNKNOWN_AND_THE_REGISTRY)
    expect(deckSelect()).toHaveDisplayValue(UNKNOWN_OPTION)
    expect(deckSelect()).toHaveAccessibleDescription(UNKNOWN_DESCRIPTION)
    expect(dispatch).not.toHaveBeenCalled()
  })

  it.each([
    ['Wood', 'wood'],
    ['Masonry', 'masonry'],
    ['Stone', 'stone'],
  ])(
    'replaces an unknown material with a chosen "%s", option and description',
    async (name, id) => {
      const { session } = renderPorch(samplePorch({ deckMaterial: 'invented-material' }))

      await choose(deckSelect(), name)

      expect(storedPorch(session)?.deckMaterial).toBe(id)
      expect(deckSelect()).toHaveDisplayValue(name)
      expect(optionsOf(deckSelect())).toStrictEqual(THE_REGISTRY)
      expect(deckSelect()).not.toHaveAccessibleDescription()
    },
  )

  it('is the next stop in the tab order after the wall tie', async () => {
    renderPorch(samplePorch())

    act(() => screen.getByRole('button', { name: 'Ledger' }).focus())
    await userEvent.tab()

    expect(deckSelect()).toHaveFocus()
  })

  it('stores a choice made with the keyboard and keeps the focus on the select', () => {
    const { session } = renderPorch(samplePorch())

    chooseWithTheKeyboard(deckSelect(), 'masonry')

    expect(storedPorch(session)?.deckMaterial).toBe('masonry')
    expect(deckSelect()).toHaveFocus()
  })
})

describe('Porch inspector other deck edits on a masonry deck', () => {
  const masonryDeck = () => samplePorch({ deckMaterial: 'masonry' })

  it('keep the material through a change of the wall tie', async () => {
    const { session } = renderPorch(masonryDeck())

    await userEvent.click(screen.getByRole('button', { name: 'Ledger' }))

    expect(storedPorch(session)).toMatchObject({ wallTie: 'ledger', deckMaterial: 'masonry' })
  })

  it('keep the material through a change of the deck drop', async () => {
    const { session } = renderPorch(masonryDeck())

    await enterLength('Deck drop', NEW_DECK_DROP_MM)

    expect(storedPorch(session)).toMatchObject({
      deckDrop: NEW_DECK_DROP_MM,
      deckMaterial: 'masonry',
    })
  })

  it('keep the material through turning the railing off and on', async () => {
    const { session } = renderPorch(masonryDeck())
    const railing = () => screen.getByRole('checkbox', { name: 'Railing' })

    await userEvent.click(railing())
    expect(storedPorch(session)?.railing).toBeUndefined()
    expect(storedPorch(session)?.deckMaterial).toBe('masonry')
    await userEvent.click(railing())

    expect(storedPorch(session)?.railing).toBeDefined()
    expect(storedPorch(session)?.deckMaterial).toBe('masonry')
  })
})

describe('Porch inspector flight "Material"', () => {
  it('comes after "Tread depth" and before "Remove" in the group of a flight', () => {
    renderPorch(samplePorch())
    const group = within(flightGroup('South steps'))
    const material = group.getByRole('combobox', { name: 'Material' })

    expect(group.getByLabelText('Tread depth').compareDocumentPosition(material)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
    expect(
      material.compareDocumentPosition(group.getByRole('button', { name: 'Remove south steps' })),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('lists Wood, Masonry, and Stone and shows the material of each flight', () => {
    renderPorch(porchWithAMasonryAndAPlainFlight())

    expect(flightSelect('South steps 1')).toHaveDisplayValue('Masonry')
    expect(flightSelect('South steps 2')).toHaveDisplayValue('Wood')
    expect(optionsOf(flightSelect('South steps 1'))).toStrictEqual(THE_REGISTRY)
    expect(optionsOf(flightSelect('South steps 2'))).toStrictEqual(THE_REGISTRY)
  })

  it.each<[string, Partial<PorchSteps>]>([
    ['with no material', {}],
    ['that stores wood', { material: 'wood' }],
    ['that stores masonry', { material: 'masonry' }],
  ])('gives no description to the select of a flight %s', (_case, stored) => {
    const porch = samplePorch()

    renderPorch({ ...porch, steps: porch.steps.map((flight) => ({ ...flight, ...stored })) })

    expect(flightSelect('South steps')).not.toHaveAccessibleDescription()
  })

  it('stores a chosen "Masonry" on that flight only, in one undo step', async () => {
    const porch = porchWithFlightsOnTwoSides()
    const { session } = renderPorch(porch)

    await choose(flightSelect('East steps'), 'Masonry')

    expect(storedPorch(session)).toStrictEqual(withEastFlightOf(porch, 'masonry'))
    act(() => session.undo())
    expect(storedPorch(session)).toStrictEqual(porch)
    expect(session.canUndo()).toBe(false)
  })

  it('names the unknown material of one flight in that flight only and writes nothing', () => {
    const dispatch = renderWithDispatchSpy(porchWithAnUnknownEastFlight())

    expect(optionsOf(flightSelect('East steps'))).toStrictEqual(UNKNOWN_AND_THE_REGISTRY)
    expect(flightSelect('East steps')).toHaveDisplayValue(UNKNOWN_OPTION)
    expect(flightSelect('East steps')).toHaveAccessibleDescription(UNKNOWN_DESCRIPTION)
    expect(optionsOf(flightSelect('South steps'))).toStrictEqual(THE_REGISTRY)
    expect(flightSelect('South steps')).not.toHaveAccessibleDescription()
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('stores a chosen "Wood" on the flight of an unknown material only', async () => {
    const porch = porchWithAnUnknownEastFlight()
    const { session } = renderPorch(porch)

    await choose(flightSelect('East steps'), 'Wood')

    expect(storedPorch(session)).toStrictEqual(withEastFlightOf(porch, 'wood'))
    expect(optionsOf(flightSelect('East steps'))).toStrictEqual(THE_REGISTRY)
    expect(flightSelect('East steps')).not.toHaveAccessibleDescription()
  })

  it('keeps an unknown material through a change of the width of that flight', async () => {
    const porch = porchWithAnUnknownEastFlight()
    const { session } = renderPorch(porch)

    await enterLength('Width', NEW_FLIGHT_WIDTH_MM, within(flightGroup('East steps')))

    expect(storedPorch(session)).toStrictEqual({
      ...porch,
      steps: porch.steps.map((flight) =>
        flight.edgeId === 'east' ? { ...flight, width: NEW_FLIGHT_WIDTH_MM } : flight,
      ),
    })
  })

  it('stands in the tab order between the fields of the flight and "Remove"', async () => {
    renderPorch(samplePorch())
    const remove = screen.getByRole('button', { name: 'Remove south steps' })

    act(() => remove.focus())
    await userEvent.tab({ shift: true })
    expect(flightSelect('South steps')).toHaveFocus()
    await userEvent.tab()

    expect(remove).toHaveFocus()
  })

  it('stores a choice made with the keyboard and keeps the focus on the select', () => {
    const { session } = renderPorch(samplePorch())

    chooseWithTheKeyboard(flightSelect('South steps'), 'masonry')

    expect(storedPorch(session)?.steps[0]?.material).toBe('masonry')
    expect(flightSelect('South steps')).toHaveFocus()
  })
})
