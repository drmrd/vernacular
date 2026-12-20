import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { mansardRoof } from '../../../core/roof/two-plane-roof-samples-test-support'
import { renderRoofInspector, storedRoof } from './roof-inspector-two-plane-test-support'

afterEach(cleanup)

const PITCH_BELOW_THE_UPPER_DEGREES = '20'
const UPPER_PITCH_BELOW_THAT_DEGREES = '10'
const UPPER_PITCH_ABOVE_THE_LOWER_DEGREES = '70'
const PITCH_ABOVE_THAT_DEGREES = '75'
const DIGITS = 2

function tanOfDegrees(degrees: string): number {
  return Math.tan((Number(degrees) * Math.PI) / 180)
}

async function typeInto(label: string, text: string) {
  const user = userEvent.setup()
  const input = screen.getByLabelText(label)
  await user.clear(input)
  await user.type(input, `${text}{Enter}`)
}

async function pressEnterIn(label: string) {
  const user = userEvent.setup()
  await user.click(screen.getByLabelText(label))
  await user.keyboard('{Enter}')
}

describe('Roof inspector Pitch and Upper pitch, which each limit the other', () => {
  it('stores a refused Pitch when Enter is pressed after Upper pitch made it valid', async () => {
    const { session } = renderRoofInspector(mansardRoof())
    await typeInto('Pitch', PITCH_BELOW_THE_UPPER_DEGREES)
    expect(screen.getByLabelText('Pitch')).toHaveAttribute('aria-invalid', 'true')
    await typeInto('Upper pitch', UPPER_PITCH_BELOW_THAT_DEGREES)

    await pressEnterIn('Pitch')

    const stored = storedRoof(session.getProject())
    expect(stored?.pitch).toBeCloseTo(tanOfDegrees(PITCH_BELOW_THE_UPPER_DEGREES), DIGITS)
    expect(stored?.profile?.breaks[0]?.pitchAbove).toBeCloseTo(
      tanOfDegrees(UPPER_PITCH_BELOW_THAT_DEGREES),
      DIGITS,
    )
    expect(screen.getByLabelText('Pitch')).not.toHaveAttribute('aria-invalid', 'true')
  })

  it('stores a refused Upper pitch when Enter is pressed after Pitch made it valid', async () => {
    const { session } = renderRoofInspector(mansardRoof())
    await typeInto('Upper pitch', UPPER_PITCH_ABOVE_THE_LOWER_DEGREES)
    expect(screen.getByLabelText('Upper pitch')).toHaveAttribute('aria-invalid', 'true')
    await typeInto('Pitch', PITCH_ABOVE_THAT_DEGREES)

    await pressEnterIn('Upper pitch')

    const stored = storedRoof(session.getProject())
    expect(stored?.pitch).toBeCloseTo(tanOfDegrees(PITCH_ABOVE_THAT_DEGREES), DIGITS)
    expect(stored?.profile?.breaks[0]?.pitchAbove).toBeCloseTo(
      tanOfDegrees(UPPER_PITCH_ABOVE_THE_LOWER_DEGREES),
      DIGITS,
    )
    expect(screen.getByLabelText('Upper pitch')).not.toHaveAttribute('aria-invalid', 'true')
  })

  it('keeps a refused Pitch refused and sends nothing when Enter is pressed with no change elsewhere', async () => {
    const roof = mansardRoof()
    const { session } = renderRoofInspector(roof)
    await typeInto('Pitch', PITCH_BELOW_THE_UPPER_DEGREES)

    await pressEnterIn('Pitch')

    expect(screen.getByLabelText('Pitch')).toHaveAttribute('aria-invalid', 'true')
    expect(storedRoof(session.getProject())).toEqual(roof)
    expect(session.canUndo()).toBe(false)
  })
})
