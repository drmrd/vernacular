import { act, fireEvent } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  BAY_KIND_ID,
  removeElements,
  setPorchSteps,
  settledFlight,
  stepsInTheWaySentence,
  type PorchSteps,
} from '../../../core'
import { southBay } from '../../../core/bay/bay-house-test-support'
import {
  BESIDE,
  contextOf,
  flight,
  house,
  porchOf,
  SIDE_STEPS,
} from '../../../core/porch/flight-beside-house-test-support'
import { installFakeClock, typingUser } from '../../plan/live-field-test-support'
import { pause, press, typeAndPause } from '../live-inspector-test-support'
import {
  eastSteps,
  field,
  FLIGHT_PRESSES,
  IN_THE_WAY,
  MOVED,
  NARROW,
  renderBesideTheBay,
  type Setup,
  TYPED_FIELDS,
  UNDER_A_HANGING_BAY,
} from './porch-inspector-steps-beside-house-test-support'
import { PORCH_FLOOR_ID, PORCH_REF } from './porch-inspector-test-support'

installFakeClock()

describe('a typed value of the porch inspector that brings steps into a bay window', () => {
  it('moves a typed position, shows the place in the field, and says so', async () => {
    const { stored } = renderBesideTheBay({ steps: flight('east', 700) })

    await typeAndPause(field('Position'), '1.4')
    await press('{Enter}')

    expect(stored().position).toBeCloseTo(1049.93, 1)
    expect(Number(field('Position').value)).toBeCloseTo(1.04993, 2)
    expect(eastSteps().getByRole('status')).toHaveTextContent(MOVED)
  })

  it.each(TYPED_FIELDS)(
    'starts the next value of $label from the place the flight had when the edit began',
    async ({ label, setup, first, moved, second, back }) => {
      const { stored } = renderBesideTheBay(setup)
      await typeAndPause(field(label), first)
      expect(stored().position).toBeCloseTo(moved, 1)
      expect(eastSteps().getByText(MOVED)).toHaveAttribute('role', 'status')

      await typeAndPause(field(label), second)

      expect(stored().position).toBeCloseTo(back, 1)
      expect(eastSteps().queryByText(MOVED)).not.toBeInTheDocument()
    },
  )

  it.each([
    { entered: 'paused on', confirm: () => Promise.resolve() },
    { entered: 'confirmed with Enter', confirm: () => press('{Enter}') },
  ])('keeps that place over a refused value $entered in between', async ({ confirm }) => {
    const { stored } = renderBesideTheBay(NARROW)
    await typeAndPause(field('Width'), '1.6')
    await typeAndPause(field('Width'), '1.7')
    await confirm()
    expect(field('Width')).toHaveAccessibleDescription(stepsInTheWaySentence('bay'))

    await typeAndPause(field('Width'), '1.2')

    expect(stored()).toMatchObject({ width: 1200, position: 900 })
  })

  it('takes a second typed position as it is', async () => {
    const { stored } = renderBesideTheBay({ steps: flight('east', 900) })
    await typeAndPause(field('Position'), '1.4')

    await typeAndPause(field('Position'), '0.7')

    expect(stored().position).toBe(700)
  })

  it('starts from the moved place after a blur, which leaves the sentence', async () => {
    const { stored } = renderBesideTheBay(NARROW)
    await typeAndPause(field('Width'), '1.6')
    await typingUser().tab()
    expect(eastSteps().getByRole('status')).toHaveTextContent(MOVED)

    await typeAndPause(field('Width'), '1.2')

    expect(stored().position).toBeCloseTo(849.93, 1)
  })

  it('starts from the place another write gave the flight during the edit', async () => {
    const { session, stored } = renderBesideTheBay(NARROW)
    await typeAndPause(field('Width'), '1.6')
    const elsewhere = { ...stored(), position: 820 }
    act(() => void session.dispatch(setPorchSteps(PORCH_FLOOR_ID, PORCH_REF.id, [elsewhere])))

    await typeAndPause(field('Width'), '1.2')

    expect(stored()).toMatchObject({ width: 1200, position: 820 })
  })

  it('keeps a cheek wall value when the width is typed next with no blur', async () => {
    const { stored } = renderBesideTheBay(UNDER_A_HANGING_BAY)
    fireEvent.change(field('Cheek wall height'), { target: { value: '0.3' } })
    pause()

    fireEvent.change(field('Width'), { target: { value: '1.1' } })
    pause()

    expect(stored()).toMatchObject({ width: 1100, cheekWalls: { height: 300 } })
    expect(stored().position).toBeCloseTo(800, 1)
  })

  it('shows the refusal of a width with no free place in its field and stores nothing', async () => {
    const { session, stored } = renderBesideTheBay(NARROW)

    await typeAndPause(field('Width'), '1.7')
    await press('{Enter}')

    expect(field('Width')).toHaveAccessibleDescription(stepsInTheWaySentence('bay'))
    expect(field('Width')).toHaveAttribute('aria-invalid', 'true')
    expect(stored()).toStrictEqual(NARROW.steps)
    expect(session.canUndo()).toBe(false)
  })

  it('records a typed edit that moved the flight as one undo step', async () => {
    const { session, stored } = renderBesideTheBay(NARROW)
    await typeAndPause(field('Width'), '1.6')
    await press('{Enter}')

    act(() => void session.undo())

    expect(stored()).toStrictEqual(NARROW.steps)
    expect(session.canUndo()).toBe(false)
  })
})

describe('a typed edit of a porch flight that Enter or Escape ends', () => {
  it.each(TYPED_FIELDS)(
    'starts the next value of $label from the moved place after Enter',
    async ({ label, setup, first, atFirst, moved, second }) => {
      const { session, stored } = renderBesideTheBay(setup)
      await typeAndPause(field(label), first)
      await press('{Enter}')

      await typeAndPause(field(label), second)
      await press('{Enter}')
      expect(stored().position).toBeCloseTo(moved, 1)
      act(() => void session.undo())

      expect(stored()).toMatchObject(atFirst)
      expect(stored().position).toBeCloseTo(moved, 1)
    },
  )

  it.each([
    { values: 'one value', typed: ['1.4'] },
    { values: 'two values', typed: ['1.4', '1.3'] },
  ])('leaves no sentence after Escape on $values that changed nothing', async ({ typed }) => {
    const context = contextOf(house([southBay()]))
    const settled = settledFlight(porchOf(BESIDE), SIDE_STEPS, context).flight as PorchSteps
    const { session, stored } = renderBesideTheBay({ steps: settled })
    for (const value of typed) await typeAndPause(field('Position'), value)
    expect(eastSteps().getByRole('status')).toHaveTextContent(MOVED)

    await press('{Escape}')

    expect(eastSteps().queryByRole('status')).not.toBeInTheDocument()
    expect(stored()).toStrictEqual(settled)
    expect(session.canUndo()).toBe(false)
  })

  it('gives back the sentence of the earlier move when Escape cancels the next edit', async () => {
    const { stored } = renderBesideTheBay({ steps: flight('east', 700) })
    await typeAndPause(field('Position'), '1.4')
    await typingUser().tab()
    await typeAndPause(field('Position'), '0.7')
    expect(eastSteps().queryByRole('status')).not.toBeInTheDocument()

    await press('{Escape}')

    expect(stored().position).toBeCloseTo(1049.93, 1)
    expect(eastSteps().getByRole('status')).toHaveTextContent(MOVED)
  })
})

describe('a press in a porch flight group while the typed field keeps the focus', () => {
  it.each(FLIGHT_PRESSES)(
    'starts the next typed value from the moved place after a press on $name',
    async ({ steps, pressInGroup, stored: pressStores }) => {
      const { stored } = renderBesideTheBay({ steps })
      await typeAndPause(field('Width'), '1.6')
      pressInGroup()

      await typeAndPause(field('Width'), '1.2')

      expect(stored()).toMatchObject({ width: 1200, ...pressStores })
      expect(stored().position).toBeCloseTo(849.93, 1)
    },
  )

  it.each(FLIGHT_PRESSES)(
    'keeps the sentence of the move over Escape after a press on $name',
    async ({ steps, pressInGroup, stored: pressStores }) => {
      const { stored } = renderBesideTheBay({ steps })
      await typeAndPause(field('Width'), '1.6')
      pressInGroup()

      await press('{Escape}')

      expect(stored()).toMatchObject({ width: 1600, ...pressStores })
      expect(stored().position).toBeCloseTo(849.93, 1)
      expect(eastSteps().getByRole('status')).toHaveTextContent(MOVED)
    },
  )
})

describe('stored porch steps that stand in the way of a bay window', () => {
  const inTheWay: Setup = { steps: flight('east', 1400) }

  it('say so on selection, with no command sent', () => {
    const { session } = renderBesideTheBay(inTheWay)

    expect(eastSteps().getByRole('status')).toHaveTextContent(IN_THE_WAY)
    expect(session.canUndo()).toBe(false)
  })

  it('stop saying so when the flight is moved clear', async () => {
    renderBesideTheBay(inTheWay)
    expect(eastSteps().getByRole('status')).toHaveTextContent(IN_THE_WAY)

    await typeAndPause(field('Position'), '0.7')
    await press('{Enter}')

    expect(eastSteps().queryByRole('status')).not.toBeInTheDocument()
  })

  it('stop saying so when the bay is removed, and say so again on undo', () => {
    const { session } = renderBesideTheBay(inTheWay)
    const bay = { kind: BAY_KIND_ID, id: southBay().id }

    act(() => void session.dispatch(removeElements([bay])))
    expect(eastSteps().queryByRole('status')).not.toBeInTheDocument()
    act(() => void session.undo())

    expect(eastSteps().getByRole('status')).toHaveTextContent(IN_THE_WAY)
  })

  it('are not spoken of while the flight is clear', () => {
    renderBesideTheBay(NARROW)

    expect(eastSteps().queryByRole('status')).not.toBeInTheDocument()
  })
})
