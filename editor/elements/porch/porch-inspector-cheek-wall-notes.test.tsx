import { describe, it, expect, afterEach } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import type { PorchCheekWalls, PorchSteps } from '../../../core'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { GRADE_WITH_RISERS_MM, enterLength, renderPorch } from './porch-inspector-test-support'

afterEach(cleanup)

const NARROWED_NOTE = 'Each wall takes at most a quarter of the width of the steps'
const CAPPED_NOTE = 'A level wall stands no higher than the deck'
/** Puts the ground 191 below the deck of the sample porch, so its two risers are 95.5 each. */
const GRADE_WITH_LOW_RISERS_MM = -641
/** Level with the floor, above the deck of the sample porch, so its flight has no riser. */
const GRADE_WITH_NO_RISER_MM = 0
/** Puts the ground 150 below the deck of the sample porch: one riser, and so no tread. */
const GRADE_WITH_ONE_RISER_MM = -600

function renderStoneFlight(
  walls: Partial<PorchCheekWalls>,
  flight: Partial<PorchSteps> = {},
  gradeElevation = GRADE_WITH_RISERS_MM,
) {
  const porch = samplePorch()
  const cheekWalls: PorchCheekWalls = { top: 'sloped', height: 200, thickness: 200, ...walls }
  const steps = porch.steps.map((step) => ({ ...step, material: 'stone', cheekWalls, ...flight }))
  renderPorch({ ...porch, steps }, { gradeElevation })
}

function field(label: 'Cheek wall height' | 'Cheek wall thickness') {
  const group = screen.getByRole('group', { name: 'South steps' })
  return within(group).getByLabelText(label)
}

describe('Porch inspector note on "Cheek wall thickness"', () => {
  it.each([600, 799])('says each wall is narrowed on a flight %d wide', (width) => {
    renderStoneFlight({}, { width })

    expect(field('Cheek wall thickness')).toHaveAccessibleDescription(NARROWED_NOTE)
    expect(field('Cheek wall thickness')).not.toHaveAttribute('aria-invalid')
  })

  it.each([800, 1200])('is absent when a wall of 200 fits a flight %d wide', (width) => {
    renderStoneFlight({}, { width })

    expect(field('Cheek wall thickness')).not.toHaveAccessibleDescription()
  })
})

describe('Porch inspector note on "Cheek wall height"', () => {
  it('says a level wall higher than one riser stops at the deck', () => {
    renderStoneFlight({ top: 'level', height: 200 })

    expect(field('Cheek wall height')).toHaveAccessibleDescription(CAPPED_NOTE)
    expect(field('Cheek wall height')).not.toHaveAttribute('aria-invalid')
  })

  it.each<[string, Partial<PorchCheekWalls>]>([
    ['a level wall of 100', { top: 'level', height: 100 }],
    ['a level wall of 187.5', { top: 'level', height: 187.5 }],
    ['a sloped wall of 200', { top: 'sloped', height: 200 }],
  ])('is absent for %s over risers of 187.5', (_case, walls) => {
    renderStoneFlight(walls)

    expect(field('Cheek wall height')).not.toHaveAccessibleDescription()
  })

  it.each([
    ['no riser', GRADE_WITH_NO_RISER_MM],
    ['one riser and no tread', GRADE_WITH_ONE_RISER_MM],
  ])('is absent on a flight with %s, which draws no walls', (_case, gradeElevation) => {
    renderStoneFlight({ top: 'level', height: 200 }, {}, gradeElevation)

    expect(field('Cheek wall height')).not.toHaveAccessibleDescription()
  })

  it('takes the riser of this porch as the limit, not the tallest riser allowed', () => {
    renderStoneFlight({ top: 'level', height: 100 }, {}, GRADE_WITH_LOW_RISERS_MM)

    expect(field('Cheek wall height')).toHaveAccessibleDescription(CAPPED_NOTE)
  })

  it('appears once a typed height passes one riser', async () => {
    renderStoneFlight({ top: 'level', height: 100 })

    await enterLength('Cheek wall height', 250)

    expect(field('Cheek wall height')).toHaveAccessibleDescription(CAPPED_NOTE)
  })
})
