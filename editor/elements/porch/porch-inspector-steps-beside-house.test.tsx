import { act, fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  BAY_KIND_ID,
  removeElements,
  setPorchSteps,
  settledFlight,
  stepsInTheWaySentence,
  type Bay,
  type PorchSteps,
} from '../../../core'
import { houseWalls, southBay } from '../../../core/bay/bay-house-test-support'
import {
  BESIDE,
  cheekWalls,
  contextOf,
  flight,
  GRADE_MM,
  house,
  porchOf,
  SIDE_STEPS,
} from '../../../core/porch/flight-beside-house-test-support'
import { installFakeClock, typingUser } from '../../plan/live-field-test-support'
import { pause, press, textField, typeAndPause } from '../live-inspector-test-support'
import { PORCH_FLOOR_ID, PORCH_REF, renderPorch, storedPorch } from './porch-inspector-test-support'

installFakeClock()

const MOVED = 'Moved to the nearest place clear of a bay window.'
const IN_THE_WAY = 'These steps run into a bay window. Move or remove them.'

interface Setup {
  steps: PorchSteps
  bay?: Bay
  gradeElevation?: number
  deckDrop?: number
}

/** A flight on the east side of a porch west of the canted bay, which is 2000 long. */
function renderBesideTheBay({ steps, bay = southBay(), gradeElevation, deckDrop }: Setup) {
  const porch = { ...porchOf(BESIDE, [steps], deckDrop), id: PORCH_REF.id }
  const { session } = renderPorch(porch, {
    gradeElevation: gradeElevation ?? GRADE_MM,
    walls: houseWalls(),
    bays: [bay],
  })
  const stored = () => storedPorch(session)!.steps[0]!
  return { session, stored }
}

function eastSteps() {
  const steps = screen.getByRole('group', { name: 'Steps' })
  return within(within(steps).getByRole('group', { name: 'East steps' }))
}

const field = (label: string) => textField(label, eastSteps())

/** 1000 wide, flush with the front of the bay. */
const NARROW: Setup = { steps: flight('east', 900, { width: 1000 }) }

/** Low level cheek walls, which pass under a bay on brackets until they are raised. */
const UNDER_A_HANGING_BAY: Setup = {
  steps: flight('east', 1400, { material: 'stone', cheekWalls: cheekWalls('level', 10) }),
  bay: southBay({ support: 'bracket' }),
  gradeElevation: -1500,
  deckDrop: 100,
}

const TYPED_FIELDS = [
  {
    label: 'Width',
    setup: NARROW,
    first: '1.6',
    atFirst: { width: 1600 },
    moved: 849.93,
    second: '1.2',
    back: 900,
  },
  {
    label: 'Tread depth',
    setup: { steps: flight('east', 1400, { treadDepth: 180 }) },
    first: '0.3',
    atFirst: { treadDepth: 300 },
    moved: 969.93,
    second: '0.19',
    back: 1400,
  },
  {
    label: 'Cheek wall height',
    setup: UNDER_A_HANGING_BAY,
    first: '0.3',
    atFirst: { cheekWalls: { height: 300 } },
    moved: 800,
    second: '0.02',
    back: 1400,
  },
]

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

  it('leaves no sentence after Escape on an edit that changed nothing', async () => {
    const context = contextOf(house([southBay()]))
    const settled = settledFlight(porchOf(BESIDE), SIDE_STEPS, context).flight as PorchSteps
    const { session, stored } = renderBesideTheBay({ steps: settled })
    await typeAndPause(field('Position'), '1.4')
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
