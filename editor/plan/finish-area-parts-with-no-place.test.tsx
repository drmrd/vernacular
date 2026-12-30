import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import type { FinishRegionPart } from '../../core'
import { startingShapes } from '../paint/finish-area-shapes'
import { areaOf, CEILING, SOUTH, WEST } from './finish-areas-section-fixtures-test-support'
import { renderAreas } from './finish-areas-section-test-support'
import { installFakeClock, typingUser } from './live-field-test-support'
import { button } from './room-finish-section-test-support'

installFakeClock()

const NO_PLACE = 'The walls here leave no place for this shape.'
const TOO_FEW = 'This shape has fewer than three corners, so it is not drawn.'

const TWO_CORNERS: FinishRegionPart = {
  kind: 'ceiling-outline',
  corners: [
    { ...SOUTH, along: { from: 'start', mm: 600 }, inMm: 600 },
    { ...WEST, along: { from: 'start', mm: 600 }, inMm: 600 },
  ],
}

const entry = (label: string) => screen.getByRole('menuitem', { name: new RegExp(`^${label}`) })

describe('a shape in "Add a part" that has no place', () => {
  it('is unavailable with its reason, and a press adds no part', async () => {
    const shapes = startingShapes('room-walls').map((shape) =>
      shape.id === 'stripe' ? { ...shape, unavailableReason: NO_PLACE } : shape,
    )
    const { onUpdate } = renderAreas({ shapes })
    const user = typingUser()
    await user.click(button('Add a part'))

    expect(entry('Stripe')).toHaveAttribute('aria-disabled', 'true')
    expect(entry('Stripe')).toHaveAccessibleDescription(NO_PLACE)
    expect(screen.getByText(NO_PLACE)).toBeVisible()
    expect(entry('Stripe')).not.toHaveTextContent(NO_PLACE)
    expect(entry('Frieze')).not.toHaveAttribute('aria-disabled')
    expect(entry('Frieze')).not.toHaveAccessibleDescription()

    await user.click(entry('Stripe'))

    expect(onUpdate).not.toHaveBeenCalled()
    expect(entry('Stripe')).toBeInTheDocument()
  })
})

describe('a chosen part with fewer than three corners', () => {
  it('says why it is not drawn, only while it has that problem', () => {
    const area = areaOf('dado', 'Dado', TWO_CORNERS)
    const { showAgain } = renderAreas({ areas: [area], ceiling: CEILING })

    expect(screen.queryByText(TOO_FEW)).not.toBeInTheDocument()

    const problem = { regionId: 'dado', partIndex: 0, problem: 'too-few-corners' as const }
    showAgain({ areas: [{ ...area, problems: [problem] }], ceiling: CEILING })

    expect(screen.getByText(TOO_FEW)).toBeVisible()
    expect(screen.queryByText(/crosses itself/)).not.toBeInTheDocument()
  })
})
