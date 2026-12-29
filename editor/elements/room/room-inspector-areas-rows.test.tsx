import { describe, expect, it } from 'vitest'
import { act, screen } from '@testing-library/react'
import { removeFinishRegion } from '../../../core'
import { regionKey } from '../../../core/commands/testing/finish-region-fixture'
import { twoRoomProject } from '../../../core/commands/testing/room-finish-fixtures'
import { installFakeClock, typingUser } from '../../plan/live-field-test-support'
import { PALETTE_COLOR } from '../../plan/room-finish-section-fixtures-test-support'
import { button, chosenIn } from '../../plan/room-finish-section-test-support'
import { press } from '../live-inspector-test-support'
import {
  addArea,
  areaRow,
  areaRowIfAny,
  click,
  onlyRegion,
  regionsOf,
  renderOnAreas,
} from './room-inspector-areas-test-support'

installFakeClock()

/** The areas as the list shows them, the topmost first, read from their remove buttons. */
function listed(): string[] {
  return screen
    .queryAllByRole('button', { name: /^Remove / })
    .map((one) => (one.getAttribute('aria-label') ?? one.textContent ?? '').slice('Remove '.length))
}

async function renderWithAreas(...shapes: ('Wainscot' | 'Frieze' | 'Stripe')[]) {
  const rendered = await renderOnAreas()
  const ids = new Map<string, string>()
  for (const shape of shapes) {
    await addArea(shape)
    ids.set(shape, regionsOf(rendered.current()).at(-1)?.id ?? '')
  }
  const stored = () => regionsOf(rendered.current()).map(({ id }) => id)
  return { ...rendered, ids, stored }
}

const spoken = () => screen.getByRole('status', { name: 'Plan live region' })

describe('the order of the areas of a room', () => {
  it('lists a new area above the older ones', async () => {
    await renderWithAreas('Wainscot', 'Frieze')

    expect(listed()).toEqual(['Frieze', 'Wainscot'])
  })

  it('keeps the focus on the button of a row that can still move that way', async () => {
    const { ids, stored } = await renderWithAreas('Wainscot', 'Frieze', 'Stripe')

    await click(button('Move Wainscot up'))

    expect(listed()).toEqual(['Stripe', 'Wainscot', 'Frieze'])
    expect(stored()).toEqual(['Frieze', 'Wainscot', 'Stripe'].map((name) => ids.get(name)))
    expect(button('Move Wainscot up')).toHaveFocus()
  })

  it('gives the focus to the other button of a row that reaches an end', async () => {
    await renderWithAreas('Wainscot', 'Frieze')

    await click(button('Move Wainscot up'))

    expect(listed()).toEqual(['Wainscot', 'Frieze'])
    expect(button('Move Wainscot down')).toHaveFocus()
  })
})

describe('an area with its name cleared', () => {
  it('reads "Unnamed area" in its row and on its remove button', async () => {
    const { current } = await renderWithAreas('Wainscot')

    await typingUser().clear(screen.getByDisplayValue('Wainscot'))
    await press('{Enter}')

    expect(onlyRegion(current()).name).toBeUndefined()
    expect(areaRow('Unnamed area')).toBeInTheDocument()
    expect(button('Remove Unnamed area')).toBeInTheDocument()
  })
})

describe('removing an area of a room', () => {
  it('takes the region and its finish in one undo step', async () => {
    const { current, session } = await renderWithAreas('Wainscot')
    await click(button(PALETTE_COLOR.name))
    const before = current()

    await click(button('Remove Wainscot'))

    expect(regionsOf(current())).toEqual([])
    expect(current().paint ?? {}).toEqual({})
    act(() => void session.undo())
    expect(current().finishRegions).toEqual(before.finishRegions)
    expect(current().paint).toEqual(before.paint)
  })

  it('hands the focus to the next row, else the one before, else "Add an area"', async () => {
    await renderWithAreas('Wainscot', 'Frieze', 'Stripe')

    await click(button('Remove Frieze'))
    expect(areaRow('Wainscot')).toHaveFocus()

    await click(button('Remove Wainscot'))
    expect(areaRow('Stripe')).toHaveFocus()

    await click(button('Remove Stripe'))
    expect(button('Add an area')).toHaveFocus()
  })
})

describe('an area that goes away under its chosen row', () => {
  function expectNoChosenArea(active: unknown) {
    expect(active).toMatchObject({ kind: 'room-walls' })
    expect(chosenIn('Applies to')).toBe('An area')
    expect(areaRowIfAny('Wainscot')).not.toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'From' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: PALETTE_COLOR.name })).not.toBeInTheDocument()
    expect(button('Add an area')).toBeInTheDocument()
  }

  it('leaves the walls of the room active after an undo, and returns on redo', async () => {
    const { current, session, surfaceSelection } = await renderWithAreas('Wainscot')
    const key = regionKey(onlyRegion(current()).id)

    act(() => void session.undo())

    expectNoChosenArea(surfaceSelection.getActiveSurface())
    expect(current().paint?.[key]).toBeUndefined()
    act(() => void session.redo())
    expect(areaRow('Wainscot')).toBeInTheDocument()
  })

  it('does the same after a removal from elsewhere', async () => {
    const { current, session, surfaceSelection } = await renderWithAreas('Wainscot')
    const { id } = onlyRegion(current())

    act(() => void session.dispatch(removeFinishRegion(id)))

    expectNoChosenArea(surfaceSelection.getActiveSurface())
  })
})

describe('what the plan speaks about the areas of a room', () => {
  it('names the area that was added, moved, or removed', async () => {
    await renderOnAreas(twoRoomProject(), { planLiveRegion: true })

    await addArea('Wainscot')
    expect(spoken()).toHaveTextContent(/wainscot/i)
    await addArea('Frieze')
    expect(spoken()).toHaveTextContent(/frieze/i)

    await click(button('Move Wainscot up'))
    expect(spoken()).toHaveTextContent(/wainscot/i)

    await click(button('Remove Frieze'))
    expect(spoken()).toHaveTextContent(/frieze/i)
  })
})
