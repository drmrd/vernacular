import { act, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { elapse, installFakeClock, typingUser } from '../plan/live-field-test-support'
import { LIVE_ENTRY_PAUSE_MS } from '../plan/use-live-entry'
import {
  ceilingField,
  LOWER,
  renderHouse,
  storyFloor,
  structureField,
  UPPER,
} from './floor-heights-test-support'

installFakeClock()

const FIT_SENTENCE =
  'The ceiling of a story must leave room for the floor above. Lower the ceiling or make the story taller.'
const HEIGHT_SENTENCE = 'The ceiling height must be above 0 and at most 100.00 m'

async function retypeCeiling(text: string) {
  const user = typingUser()
  await user.clear(ceilingField())
  await user.type(ceilingField(), text)
}

describe('Editing the ceiling height of the active floor', () => {
  it.each([
    { active: 'g', stored: 2400, other: 'u', otherStored: 2200 },
    { active: 'u', stored: 2200, other: 'g', otherStored: 2400 },
  ])(
    'applies after a pause to floor "$active" alone, as one undo step',
    async ({ active, stored, other, otherStored }) => {
      const { session, ceilingOf } = renderHouse([LOWER, UPPER], { active })

      await retypeCeiling('2.5')
      elapse(LIVE_ENTRY_PAUSE_MS)
      expect(ceilingOf(active)).toBe(2500)
      await retypeCeiling('2.55{Enter}')

      expect(ceilingOf(active)).toBe(2550)
      expect(ceilingOf(other)).toBe(otherStored)
      act(() => session.undo())
      expect(ceilingOf(active)).toBe(stored)
      expect(session.canUndo()).toBe(false)
      expect(ceilingField()).toHaveValue(String(stored / 1000))
    },
  )

  it('takes the floor structure above along, both ways', async () => {
    const { session } = renderHouse([LOWER, UPPER])

    await retypeCeiling('2.5{Enter}')
    expect(structureField()).toHaveValue('0.2')

    act(() => session.undo())
    expect(structureField()).toHaveValue('0.3')
  })

  it.each([
    { what: 'a ceiling that reaches the floor above', text: '2.7', sentence: FIT_SENTENCE },
    { what: 'a ceiling of no height', text: '0', sentence: HEIGHT_SENTENCE },
  ])('says why at the field and changes nothing for $what', async ({ text, sentence }) => {
    const { session } = renderHouse([LOWER, UPPER])
    const before = structuredClone(session.getProject())

    await retypeCeiling(text)
    elapse(LIVE_ENTRY_PAUSE_MS)
    expect(screen.getByRole('status')).toHaveTextContent(sentence)
    await typingUser().type(ceilingField(), '{Enter}')

    expect(screen.getByRole('alert')).toHaveTextContent(sentence)
    expect(ceilingField()).toHaveAccessibleDescription(sentence)
    expect(ceilingField()).toHaveAttribute('aria-invalid', 'true')
    expect(ceilingField()).toHaveValue(text)
    expect(structureField()).toHaveValue('0.3')
    expect(session.getProject()).toEqual(before)
    expect(session.canUndo()).toBe(false)
  })
})

describe('Switching the active floor with a ceiling height being edited', () => {
  it('keeps an applied value on its floor as one undo step and shows the new floor', async () => {
    const { session, activate, ceilingOf } = renderHouse([LOWER, UPPER])
    await retypeCeiling('2.5')
    elapse(LIVE_ENTRY_PAUSE_MS)

    activate('u')

    expect(ceilingField()).toHaveValue('2.2')
    expect(ceilingOf('g')).toBe(2500)
    expect(ceilingOf('u')).toBe(2200)
    act(() => session.undo())
    expect(ceilingOf('g')).toBe(2400)
    expect(session.canUndo()).toBe(false)
  })

  it('applies a text still waiting for its pause to its own floor when a press leaves the field', async () => {
    const { activate, ceilingOf } = renderHouse([LOWER, UPPER])
    await retypeCeiling('2.5')

    // A press on a floor button takes the focus from the field before the floor changes.
    await typingUser().click(document.body)
    activate('u')

    expect(ceilingOf('g')).toBe(2500)
    expect(ceilingOf('u')).toBe(2200)
    expect(ceilingField()).toHaveValue('2.2')
  })

  it('does not apply a text still waiting for its pause to the new floor', async () => {
    const { activate, ceilingOf } = renderHouse([LOWER, UPPER])
    await retypeCeiling('2.5')

    activate('u')
    elapse(LIVE_ENTRY_PAUSE_MS)

    expect(ceilingField()).toHaveValue('2.2')
    expect(ceilingOf('u')).toBe(2200)
  })

  it('takes neither a refused text nor its sentence to the new floor', async () => {
    const { activate } = renderHouse([LOWER, UPPER])
    await retypeCeiling('2.7')
    elapse(LIVE_ENTRY_PAUSE_MS)
    expect(screen.getByRole('status')).toHaveTextContent(FIT_SENTENCE)

    activate('u')

    expect(ceilingField()).toHaveValue('2.2')
    expect(ceilingField()).not.toHaveAttribute('aria-invalid')
    expect(screen.queryByText(FIT_SENTENCE)).toBeNull()
    activate('g')
    expect(ceilingField()).toHaveValue('2.4')
  })

  it('shows the floor structure above the new floor', () => {
    const attic = storyFloor({ id: 'attic', elevation: 5300, ceiling: 2000 })
    const { activate } = renderHouse([LOWER, UPPER, attic])
    expect(structureField()).toHaveValue('0.3')

    activate('u')

    expect(ceilingField()).toHaveValue('2.2')
    expect(structureField()).toHaveValue('0.4')
  })
})

describe('The ceiling height of a floor among others', () => {
  const cellar = storyFloor({ id: 'cellar', elevation: -2700, ceiling: 2300 })
  const wing = storyFloor({ id: 'wing', elevation: 0, ceiling: 2300 })

  it.each([
    { what: 'a basement', floors: [LOWER, cellar], active: 'cellar' },
    { what: 'one of two floors at one elevation', floors: [LOWER, wing, UPPER], active: 'wing' },
  ])('is shown and edited for $what', async ({ floors, active }) => {
    const { ceilingOf } = renderHouse(floors, { active })
    expect(ceilingField()).toHaveValue('2.3')
    expect(structureField()).toHaveValue('0.4')

    await retypeCeiling('2.5{Enter}')

    expect(ceilingOf(active)).toBe(2500)
    expect(ceilingOf('g')).toBe(2400)
    expect(structureField()).toHaveValue('0.2')
  })
})
