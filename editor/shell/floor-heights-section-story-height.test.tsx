import { act, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { addFloor, type UnitSystem } from '../../core'
import { elapse, installFakeClock, typingUser } from '../plan/live-field-test-support'
import { LIVE_ENTRY_PAUSE_MS } from '../plan/use-live-entry'
import {
  ceilingField,
  floorHeights,
  LOWER,
  queryStoryField,
  queryStructureField,
  renderHouse,
  storyField,
  storyFloor,
  structureField,
  UPPER,
} from './floor-heights-test-support'

installFakeClock()

const FIT_SENTENCE =
  'The ceiling of a story must leave room for the floor above. Lower the ceiling or make the story taller.'
const HEIGHT_SENTENCE = 'The story height must be above 0 and at most 100.00 m'

const ATTIC = storyFloor({ id: 'attic', elevation: 5300, ceiling: 2000 })
const THREE_FLOORS = [LOWER, UPPER, ATTIC]

async function retype(field: HTMLElement, text: string) {
  const user = typingUser()
  await user.clear(field)
  await user.type(field, text)
}

const unitPicker = (name: string) => within(floorHeights()).getByRole('group', { name })

/** Tabs on until the focus has been through the picker and left it. */
async function tabThrough(picker: HTMLElement) {
  const user = typingUser()
  await user.tab()
  expect(picker).toContainElement(document.activeElement as HTMLElement)
  // One tab for each button at most, so a picker that holds on to the focus fails here.
  const buttons = within(picker).getAllByRole('button').length
  for (let tabs = 0; tabs < buttons && picker.contains(document.activeElement); tabs++) {
    await user.tab()
  }
  expect(picker).not.toContainElement(document.activeElement as HTMLElement)
}

describe('The story height of the active floor', () => {
  it.each<{ units: UnitSystem; unit: string; ceiling: number; above: number; shown: string }>([
    { units: 'metric', unit: 'm', ceiling: 2400, above: 2700, shown: '2.7' },
    { units: 'imperial', unit: 'ft', ceiling: 2438.4, above: 2743.2, shown: '9' },
  ])('is shown in the unit of a $units project', ({ units, unit, ceiling, above, shown }) => {
    renderHouse(
      [
        storyFloor({ id: 'g', elevation: 0, ceiling }),
        storyFloor({ id: 'u', elevation: above, ceiling }),
      ],
      { units },
    )

    expect(storyField()).toHaveValue(shown)
    const picker = unitPicker('Story height unit')
    expect(within(picker).getByRole('button', { name: unit, pressed: true })).toBeVisible()
  })

  it('is reached by keyboard between the ceiling height and the floor structure above', async () => {
    renderHouse([LOWER, UPPER])

    await typingUser().click(ceilingField())
    await tabThrough(unitPicker('Ceiling height unit'))
    expect(storyField()).toHaveFocus()
    await tabThrough(unitPicker('Story height unit'))

    expect(structureField()).toHaveFocus()
  })

  it.each([
    { what: 'the only floor', floors: [LOWER], active: 'g' },
    { what: 'the top floor', floors: [LOWER, UPPER], active: 'u' },
    {
      what: 'a floor level with the top one',
      floors: [LOWER, UPPER, storyFloor({ id: 'wing', elevation: 2700, ceiling: 2300 })],
      active: 'wing',
    },
  ])('is not there on $what', ({ floors, active }) => {
    renderHouse(floors, { active })

    expect(queryStoryField()).toBeNull()
  })

  it('appears when a floor is added above and goes when that is undone', () => {
    const { session } = renderHouse([LOWER])

    act(() => void session.dispatch(addFloor('Upper', { id: 'u', elevation: 2700 })))
    expect(storyField()).toHaveValue('2.7')

    act(() => void session.undo())
    expect(queryStoryField()).toBeNull()
    expect(queryStructureField()).toBeNull()
  })
})

describe('Editing the story height of the active floor', () => {
  it.each([
    { active: 'g', shown: '2.7', paused: [0, 3000, 5600], entered: [0, 3100, 5700] },
    { active: 'u', shown: '2.6', paused: [0, 2700, 5700], entered: [0, 2700, 5800] },
  ])(
    'moves the floors above floor "$active" after a pause, as one undo step',
    async ({ active, shown, paused, entered }) => {
      const { session, elevations } = renderHouse(THREE_FLOORS, { active })

      await retype(storyField(), '3')
      elapse(LIVE_ENTRY_PAUSE_MS)
      expect(elevations()).toEqual(paused)
      await retype(storyField(), '3.1{Enter}')
      expect(elevations()).toEqual(entered)

      act(() => void session.undo())
      expect(elevations()).toEqual([0, 2700, 5300])
      expect(session.canUndo()).toBe(false)
      expect(storyField()).toHaveValue(shown)
    },
  )

  it('takes the floor structure above along and leaves the ceiling height', async () => {
    const { session, ceilingOf } = renderHouse([LOWER, UPPER])

    await retype(storyField(), '3{Enter}')

    expect(structureField()).toHaveValue('0.6')
    expect(ceilingField()).toHaveValue('2.4')
    expect(ceilingOf('g')).toBe(2400)
    act(() => void session.undo())
    expect(structureField()).toHaveValue('0.3')
  })

  it('moves a basement down and leaves the ground floor', async () => {
    const cellar = storyFloor({ id: 'cellar', elevation: -2688, ceiling: 2300 })
    const { elevations, ceilingOf } = renderHouse([LOWER, UPPER, cellar], { active: 'cellar' })
    expect(storyField()).toHaveValue('2.688')
    expect(structureField()).toHaveValue('0.388')

    await retype(storyField(), '3{Enter}')

    expect(elevations()).toEqual([0, 2700, -3000])
    expect(ceilingOf('cellar')).toBe(2300)
    expect(structureField()).toHaveValue('0.7')
  })

  it.each([
    { what: 'a story too low for its ceiling', text: '2.4', sentence: FIT_SENTENCE },
    { what: 'a story of no height', text: '0', sentence: HEIGHT_SENTENCE },
  ])('says why at the field and changes nothing for $what', async ({ text, sentence }) => {
    const { session } = renderHouse([LOWER, UPPER])
    const before = structuredClone(session.getProject())

    await retype(storyField(), text)
    elapse(LIVE_ENTRY_PAUSE_MS)
    expect(screen.getByRole('status')).toHaveTextContent(sentence)
    await typingUser().type(storyField(), '{Enter}')

    expect(screen.getByRole('alert')).toHaveTextContent(sentence)
    expect(storyField()).toHaveAccessibleDescription(sentence)
    expect(storyField()).toHaveAttribute('aria-invalid', 'true')
    expect(storyField()).toHaveValue(text)
    expect(session.getProject()).toEqual(before)
    expect(session.canUndo()).toBe(false)
  })

  it('lets a refused ceiling height be entered again after the story is raised', async () => {
    const { session, ceilingOf, elevationOf } = renderHouse([LOWER, UPPER])
    await retype(ceilingField(), '2.7{Enter}')
    expect(ceilingOf('g')).toBe(2400)

    await retype(storyField(), '3{Enter}')
    expect(ceilingField()).toHaveValue('2.7')
    expect(ceilingField()).toHaveAccessibleDescription(FIT_SENTENCE)
    await typingUser().type(ceilingField(), '{Enter}')

    expect(ceilingOf('g')).toBe(2700)
    expect(ceilingField()).not.toHaveAttribute('aria-invalid')
    act(() => void session.undo())
    expect([ceilingOf('g'), elevationOf('u')]).toEqual([2400, 3000])
    act(() => void session.undo())
    expect(elevationOf('u')).toBe(2700)
    expect(session.canUndo()).toBe(false)
  })

  it.each([
    { when: 'straight away', others: [] },
    { when: 'after another height', others: ['3.1'] },
  ])(
    'takes its shown text, typed $when, for the finer height it has stored',
    async ({ others }) => {
      // The upper story is 2700.4 mm, which the field shows as 2.7.
      const upper = storyFloor({ id: 'u', elevation: 2688.4, ceiling: 2200 })
      const attic = storyFloor({ id: 'attic', elevation: 2688.4 + 2700.4, ceiling: 2000 })
      const { session } = renderHouse([LOWER, upper, attic], { active: 'u' })
      const before = structuredClone(session.getProject())
      expect(storyField()).toHaveValue('2.7')

      for (const other of others) {
        await retype(storyField(), other)
        elapse(LIVE_ENTRY_PAUSE_MS)
      }
      await retype(storyField(), '2.7{Enter}')

      expect(session.getProject()).toEqual(before)
      expect(session.canUndo()).toBe(false)
    },
  )

  it('gives every elevation back on Escape', async () => {
    const { session, elevations } = renderHouse(THREE_FLOORS)
    await retype(storyField(), '3')
    elapse(LIVE_ENTRY_PAUSE_MS)
    expect(elevations()).toEqual([0, 3000, 5600])

    await typingUser().type(storyField(), '{Escape}')

    expect(elevations()).toEqual([0, 2700, 5300])
    expect(storyField()).toHaveValue('2.7')
    expect(session.canUndo()).toBe(false)
  })
})

describe('Switching the active floor with a story height being edited', () => {
  it('keeps an applied value as one undo step and shows the new floor', async () => {
    const { session, activate, elevations } = renderHouse(THREE_FLOORS)
    await retype(storyField(), '3')
    elapse(LIVE_ENTRY_PAUSE_MS)

    activate('u')

    expect(storyField()).toHaveValue('2.6')
    expect(elevations()).toEqual([0, 3000, 5600])
    act(() => void session.undo())
    expect(elevations()).toEqual([0, 2700, 5300])
    expect(session.canUndo()).toBe(false)
  })

  it('applies a text still waiting for its pause to its own floor when a press leaves the field', async () => {
    const { activate, elevations } = renderHouse(THREE_FLOORS)
    await retype(storyField(), '3')

    // A press on a floor button takes the focus from the field before the floor changes.
    await typingUser().click(document.body)
    activate('u')

    expect(elevations()).toEqual([0, 3000, 5600])
    expect(storyField()).toHaveValue('2.6')
  })

  it('does not apply a text still waiting for its pause to the new floor', async () => {
    const { activate, elevationOf } = renderHouse(THREE_FLOORS)
    await retype(storyField(), '3')

    activate('u')
    elapse(LIVE_ENTRY_PAUSE_MS)

    expect(storyField()).toHaveValue('2.6')
    expect(Number(elevationOf('attic')) - Number(elevationOf('u'))).toBe(2600)
  })
})
