import { describe, expect, it } from 'vitest'
import { act, screen, within } from '@testing-library/react'
import { assignSurfaceTreatment, type PatternFinish } from '../../core'
import { installFakeClock } from '../plan/live-field-test-support'
import {
  BRICK_FIELDS,
  FLEMISH,
  MODULAR_BRICK,
  bondOf,
  chooseSize,
  field,
  inSize,
  renderBond,
  sizeList,
} from './cladding-values-brick-size-test-support'
import { LEFT, claddingOf } from './cladding-values-fixtures-test-support'

installFakeClock()

const MADE_TODAY = ['Modular', 'Standard, 1920', 'Engineer modular', 'Norman', 'Roman', 'UK metric']
const OLDER = [
  'Common brick, 1889',
  'Common brick, New England',
  'Common brick, Western States',
  'Pressed face brick',
  'Roman, 1889',
  'Handmade, early 1700s',
]

const MODULAR_NOTE =
  '7 5/8 by 2 1/4 in., 3/8 in. joint (nominal 8 by 2 2/3 in.). The usual brick of the United States today.'
const ROMAN_1889_NOTE =
  '12 by 1 1/2 in., 1/4 in. joint. The size the United States trade adopted in 1889.'
const CUSTOM_NOTE = 'The lengths below. Measure a few bricks and ten courses of the wall.'

/** Flemish bond in a brick length that no listed size has. */
const TYPED: PatternFinish = { ...FLEMISH, brick: { ...MODULAR_BRICK, length: 250 } }

const customOption = () => within(sizeList()).queryByRole('option', { name: 'Custom size' })

const optionsOf = (group: string) =>
  within(within(sizeList()).getByRole('group', { name: group }))
    .getAllByRole('option')
    .map((option) => option.textContent)

describe('the controls of a brick bond', () => {
  it('stand under the mortar color: the size list, then length, course, and joint', () => {
    renderBond(FLEMISH)

    const inOrder = [
      screen.getByRole('group', { name: 'Mortar' }),
      sizeList(),
      ...BRICK_FIELDS.map(field),
    ]
    const positions = inOrder
      .slice(1)
      .map((element, index) => inOrder[index]!.compareDocumentPosition(element))
    expect(positions).toEqual(positions.map(() => Node.DOCUMENT_POSITION_FOLLOWING))
    expect(screen.getAllByRole('textbox')).toHaveLength(BRICK_FIELDS.length)
  })

  it.each([
    ['coursed-stone', 'Course height'],
    ['clapboard', 'Exposure'],
  ])('leave %s with its one field, "%s", and no size list', (patternId, label) => {
    renderBond(claddingOf(patternId))

    expect(screen.getAllByRole('textbox')).toEqual([field(label)])
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })

  it.each(['Brick size', ...BRICK_FIELDS])('name "%s" with a label on view', (name) => {
    renderBond(FLEMISH)

    const control = name === 'Brick size' ? sizeList() : field(name)
    expect(screen.getByText(name, { selector: 'label' })).toHaveProperty('control', control)
  })
})

describe('the list of brick sizes', () => {
  it('holds six sizes made today and six older ones, in the order of the registry', () => {
    renderBond(FLEMISH)

    expect(optionsOf('Sizes made today')).toEqual(MADE_TODAY)
    expect(optionsOf('Older sizes')).toEqual(OLDER)
    expect(within(sizeList()).getAllByRole('option')).toHaveLength(MADE_TODAY.length + OLDER.length)
  })

  it('shows "Modular" for a new bond, described by the note of that size', () => {
    renderBond(FLEMISH)

    expect(sizeList()).toHaveDisplayValue('Modular')
    expect(sizeList()).toHaveAccessibleDescription(MODULAR_NOTE)
  })

  it('stores the brick and course of a chosen size, and keeps the bond and colors', async () => {
    const { dispatch, stored } = renderBond(FLEMISH)

    await chooseSize('Roman, 1889')

    const brick = { length: 304.8, width: 101.6, joint: 6.4 }
    const expected = { ...FLEMISH, scale: 44.5, brick }
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(dispatch.mock.calls[0]?.[0].type).toBe('paint/assign')
    expect(dispatch.mock.calls[0]?.[0].params).toStrictEqual(
      assignSurfaceTreatment(LEFT, expected).params,
    )
    expect(stored()).toStrictEqual(expected)
  })

  it('says the note of the newly chosen size as a status', async () => {
    renderBond(FLEMISH)
    const note = screen.getByText(MODULAR_NOTE)
    expect(note).toHaveAttribute('role', 'status')

    await chooseSize('Roman, 1889')

    expect(note).toHaveTextContent(ROMAN_1889_NOTE)
    expect(sizeList()).toHaveAccessibleDescription(ROMAN_1889_NOTE)
  })

  it('brings the old size back with one undo', async () => {
    const { session, stored } = renderBond(FLEMISH)
    await chooseSize('Roman, 1889')

    act(() => {
      session.undo()
    })

    expect(stored()).toStrictEqual(FLEMISH)
    expect(session.canUndo()).toBe(false)
    expect(sizeList()).toHaveDisplayValue('Modular')
  })
})

describe('a brick size that no entry has', () => {
  it('shows "Custom size" at the head of the list, which cannot be chosen', () => {
    renderBond(TYPED)

    const [head] = within(sizeList()).getAllByRole('option')
    expect(sizeList()).toHaveDisplayValue('Custom size')
    expect(head).toHaveTextContent('Custom size')
    expect(head).toBeDisabled()
    expect(sizeList()).toHaveAccessibleDescription(CUSTOM_NOTE)
  })

  it('takes "Custom size" away when an undo brings a listed size back', () => {
    const { session } = renderBond(FLEMISH)
    act(() => {
      session.dispatch(assignSurfaceTreatment(LEFT, TYPED))
    })
    expect(customOption()).toBeInTheDocument()

    act(() => {
      session.undo()
    })

    expect(customOption()).not.toBeInTheDocument()
    expect(sizeList()).toHaveDisplayValue('Modular')
  })
})

describe('a brick size beside its bond', () => {
  it('keeps running bond for a long brick, and notes the bond usual for it', async () => {
    const { stored } = renderBond(bondOf('brick-running-bond'))

    await chooseSize('Norman')
    expect(sizeList()).toHaveAccessibleDescription(/one-third running bond/i)
    await chooseSize('Roman')

    expect(sizeList()).toHaveAccessibleDescription(/one-third running bond/i)
    expect(stored()).toMatchObject({ patternId: 'brick-running-bond', scale: 50.8 })
  })

  it('keeps one-third running bond when the modular brick is chosen', async () => {
    const bond = inSize(bondOf('brick-one-third-running-bond'), 'norman')
    const { stored } = renderBond(bond)

    await chooseSize('Modular')

    expect(stored()).toMatchObject({
      patternId: 'brick-one-third-running-bond',
      brick: MODULAR_BRICK,
    })
  })
})
