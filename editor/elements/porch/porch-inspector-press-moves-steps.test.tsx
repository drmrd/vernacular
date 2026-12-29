import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { stepsInTheWaySentence } from '../../../core'
import { installFakeClock } from '../../plan/live-field-test-support'
import { press, typeAndPause } from '../live-inspector-test-support'
import {
  eastSteps,
  field,
  MOVED,
  renderBesideTheBay,
  SLOPED_UNDER_A_HANGING_BAY,
  WIDE_BESIDE_A_HANGING_BAY,
} from './porch-inspector-steps-beside-house-test-support'

installFakeClock()

describe('a press in a porch flight group that brings the steps into a bay window', () => {
  const pressLevel = () => fireEvent.click(eastSteps().getByRole('button', { name: 'Level' }))

  it('moves the steps and says so', () => {
    const { stored } = renderBesideTheBay(SLOPED_UNDER_A_HANGING_BAY)

    pressLevel()

    expect(stored()).toMatchObject({ cheekWalls: { top: 'level' } })
    expect(stored().position).toBeCloseTo(800, 1)
    expect(eastSteps().getByRole('status')).toHaveTextContent(MOVED)
  })

  it('keeps its sentence over Escape in a typed field that kept the focus', async () => {
    const { stored } = renderBesideTheBay(SLOPED_UNDER_A_HANGING_BAY)
    await typeAndPause(field('Width'), '1.1')
    expect(eastSteps().queryByRole('status')).not.toBeInTheDocument()
    pressLevel()

    await press('{Escape}')

    expect(stored()).toMatchObject({ width: 1100, cheekWalls: { top: 'level' } })
    expect(stored().position).toBeCloseTo(850, 1)
    expect(eastSteps().getByRole('status')).toHaveTextContent(MOVED)
  })

  it('keeps the sentence of an earlier move when the edge has no place for the pressed steps', async () => {
    const { stored } = renderBesideTheBay(WIDE_BESIDE_A_HANGING_BAY)
    await typeAndPause(field('Position'), '1.2')
    await press('{Enter}')
    const moved = stored()
    expect(eastSteps().getByRole('status')).toHaveTextContent(MOVED)

    pressLevel()

    expect(stored()).toStrictEqual(moved)
    expect(screen.getByText(stepsInTheWaySentence('bay'))).toBeInTheDocument()
    expect(eastSteps().getByRole('status')).toHaveTextContent(MOVED)
  })
})
