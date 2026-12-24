import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { createWall, type UnitSystem } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import {
  ceilingField,
  floorHeights,
  LOWER,
  queryFloorHeights,
  queryStructureField,
  renderHouse,
  storyField,
  storyFloor,
  structureField,
  UPPER,
} from './floor-heights-test-support'
import { renderInspector } from './inspector-test-support'

afterEach(cleanup)

const WALL = createWall({ x: 0, y: 0 }, { x: 1000, y: 0 }, { id: 'w1' })
const OTHER_WALL = createWall({ x: 0, y: 1000 }, { x: 1000, y: 1000 }, { id: 'w2' })

describe('Inspector floor heights with nothing selected', () => {
  it.each([
    { plan: 'an empty plan', walls: [], hint: 'Draw your first wall to get started' },
    { plan: 'a plan with a wall', walls: [WALL], hint: 'Nothing selected yet' },
  ])('stands above the hint of $plan', ({ walls, hint }) => {
    renderInspector({ walls })

    const title = screen.getByText('Floor heights')
    expect(title).toHaveClass('ds-section-label')
    expect(floorHeights().compareDocumentPosition(screen.getByText(hint))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
  })

  it.each([
    { what: 'one element is', keys: ['wall:w1'] },
    { what: 'two elements are', keys: ['wall:w1', 'wall:w2'] },
  ])('is gone while $what selected, and comes back', ({ keys }) => {
    const { selection } = renderInspector({ walls: [WALL, OTHER_WALL] })
    expect(floorHeights()).toBeInTheDocument()

    act(() => selection.setSelection(keys.map(elementRefOf)))
    expect(queryFloorHeights()).toBeNull()

    act(() => selection.setSelection([]))
    expect(floorHeights()).toBeInTheDocument()
  })

  it('is absent from a project with no floors', () => {
    renderHouse([])

    expect(queryFloorHeights()).toBeNull()
  })

  it.each<{ units: UnitSystem; unit: string; floors: number[]; shown: [string, string] }>([
    { units: 'metric', unit: 'm', floors: [2400, 2700], shown: ['2.4', '0.3'] },
    { units: 'imperial', unit: 'ft', floors: [2438.4, 2743.2], shown: ['8', '1'] },
  ])(
    'shows the ceiling height and the floor structure above in a $units project',
    ({ units, unit, floors: [ceiling = 0, above = 0], shown: [ceilingText, depthText] }) => {
      renderHouse(
        [
          storyFloor({ id: 'g', elevation: 0, ceiling }),
          storyFloor({ id: 'u', elevation: above, ceiling }),
        ],
        { units },
      )

      expect(ceilingField()).toHaveValue(ceilingText)
      expect(structureField()).toHaveValue(depthText)
      const picker = within(floorHeights()).getByRole('group', { name: 'Ceiling height unit' })
      expect(within(picker).getByRole('button', { name: unit, pressed: true })).toBeVisible()
    },
  )

  it('shows the depth of a ceiling that reaches past the floor above as it is', () => {
    renderHouse([storyFloor({ id: 'g', elevation: 0, ceiling: 2800 }), UPPER])

    expect(ceilingField()).toHaveValue('2.8')
    expect(structureField()).toHaveValue('-0.1')
  })

  it('does not let the floor structure above be typed', async () => {
    const { session } = renderHouse([LOWER, UPPER])
    const before = structuredClone(session.getProject())

    expect(structureField()).toHaveAttribute('readonly')
    await userEvent.setup().type(structureField(), '9{Enter}')

    expect(structureField()).toHaveValue('0.3')
    expect(session.getProject()).toEqual(before)
    expect(session.canUndo()).toBe(false)
  })
})

const STORY_NOTICE = 'From this floor to the floor above'

describe('The notice at the story height', () => {
  it('says what the height is, on screen and as the description of the field', () => {
    renderHouse([LOWER, UPPER])

    expect(within(floorHeights()).getByText(STORY_NOTICE)).toBeVisible()
    expect(storyField()).toHaveAccessibleDescription(STORY_NOTICE)
    expect(storyField()).not.toHaveAttribute('aria-invalid')
    expect(ceilingField()).not.toHaveAccessibleDescription()
  })

  it('gives way to a refusal and comes back when the refused text is dropped', async () => {
    renderHouse([LOWER, UPPER])
    const user = userEvent.setup()

    await user.clear(storyField())
    await user.type(storyField(), '0{Enter}')
    expect(storyField()).toHaveAccessibleDescription(
      'The story height must be above 0 and at most 100.00 m',
    )
    expect(screen.queryByText(STORY_NOTICE)).toBeNull()

    await user.type(storyField(), '{Escape}')
    expect(storyField()).toHaveAccessibleDescription(STORY_NOTICE)
  })
})

const LEVEL_UPPER = storyFloor({ id: 'wing', elevation: 2700, ceiling: 2300 })

describe('Inspector floor heights of a floor with no floor above it', () => {
  it.each([
    { what: 'the only floor', floors: [LOWER], active: 'g', shown: '2.4' },
    { what: 'the top floor', floors: [LOWER, UPPER], active: 'u', shown: '2.2' },
    {
      what: 'a floor level with the top one',
      floors: [LOWER, UPPER, LEVEL_UPPER],
      active: 'wing',
      shown: '2.3',
    },
  ])('shows the ceiling height alone on $what', ({ floors, active, shown }) => {
    renderHouse(floors, { active })

    expect(ceilingField()).toHaveValue(shown)
    expect(queryStructureField()).toBeNull()
  })
})
