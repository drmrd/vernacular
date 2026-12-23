import { describe, it, expect, afterEach } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { formatPitch } from '../pitch-entry'
import { pressEnterIn, typeInto } from '../field-entry-test-support'
import { enterLength, renderPorch, storedPorch } from './porch-inspector-test-support'
import {
  MANSARD_BREAK_HEIGHT_MM,
  MANSARD_UPPER_PITCH,
  comesAfter,
  degreesOf,
  mansardPorch,
  storedBreak,
} from './porch-mansard-test-support'

afterEach(cleanup)

const UPPER_PITCH_SENTENCE = 'Upper pitch must be at least 0 and below Pitch'
const NEW_UPPER_PITCH_DEGREES = 10
const UPPER_PITCH_ABOVE_THE_LOWER_DEGREES = 75
const PITCH_BELOW_THE_UPPER_DEGREES = 10
const UPPER_PITCH_BELOW_THAT_DEGREES = 5
const PITCH_ABOVE_THAT_DEGREES = 78
const NEW_BREAK_HEIGHT_MM = 800
const MAXIMUM_DEGREE_ERROR = 0.1

function expectDegrees(pitch: number | undefined, degrees: number): void {
  expect(Math.abs(degreesOf(pitch) - degrees)).toBeLessThan(MAXIMUM_DEGREE_ERROR)
}

describe('the Upper pitch field of the porch inspector', () => {
  it('is absent for a porch roof with no profile', () => {
    renderPorch(samplePorch())

    expect(screen.queryByLabelText('Upper pitch')).not.toBeInTheDocument()
  })

  it('shows the stored upper pitch between Break height and Overhang for a mansard porch', () => {
    renderPorch(mansardPorch())

    expect(screen.getByLabelText('Upper pitch')).toHaveValue(
      formatPitch(MANSARD_UPPER_PITCH, 'metric'),
    )
    expect(comesAfter('Upper pitch', 'Break height')).toBe(true)
    expect(comesAfter('Overhang', 'Upper pitch')).toBe(true)
  })

  it('stores the new upper pitch with the rest of the roof unchanged, in one undo step', async () => {
    const { session } = renderPorch(mansardPorch())

    await typeInto('Upper pitch', String(NEW_UPPER_PITCH_DEGREES))

    const roof = storedPorch(session)?.roof
    expect(roof?.pitch).toBe(mansardPorch().roof?.pitch)
    expect(roof?.overhang).toBe(mansardPorch().roof?.overhang)
    expect(storedBreak(session)?.height).toBe(MANSARD_BREAK_HEIGHT_MM)
    expectDegrees(storedBreak(session)?.pitchAbove, NEW_UPPER_PITCH_DEGREES)
    act(() => session.undo())
    expect(storedPorch(session)).toStrictEqual(mansardPorch())
    expect(session.canUndo()).toBe(false)
  })

  it('undoes an upper pitch edit and a break height edit in a row in two steps, the newest first', async () => {
    const { session } = renderPorch(mansardPorch())

    await typeInto('Upper pitch', String(NEW_UPPER_PITCH_DEGREES))
    await enterLength('Break height', NEW_BREAK_HEIGHT_MM)
    expect(storedBreak(session)?.height).toBe(NEW_BREAK_HEIGHT_MM)
    act(() => session.undo())
    expect(storedBreak(session)?.height).toBe(MANSARD_BREAK_HEIGHT_MM)
    expectDegrees(storedBreak(session)?.pitchAbove, NEW_UPPER_PITCH_DEGREES)
    act(() => session.undo())

    expect(storedPorch(session)).toStrictEqual(mansardPorch())
    expect(session.canUndo()).toBe(false)
  })

  it('stores a deck when the upper pitch is 0', async () => {
    const { session } = renderPorch(mansardPorch())

    await typeInto('Upper pitch', '0')

    expect(storedBreak(session)).toStrictEqual({
      height: MANSARD_BREAK_HEIGHT_MM,
      pitchAbove: 0,
    })
    expect(screen.getByLabelText('Upper pitch')).not.toHaveAttribute('aria-invalid', 'true')
  })

  it('stores a deck when the upper pitch is 0 rise in 12 of an imperial project', async () => {
    const { session } = renderPorch(mansardPorch(), { units: 'imperial' })

    await typeInto('Upper pitch', '0')

    expect(storedBreak(session)?.pitchAbove).toBe(0)
  })

  it('refuses an upper pitch above Pitch with the sentence of the porch rules and stores nothing', async () => {
    const { session } = renderPorch(mansardPorch())

    await typeInto('Upper pitch', String(UPPER_PITCH_ABOVE_THE_LOWER_DEGREES))

    expect(screen.getByText(UPPER_PITCH_SENTENCE)).toBeInTheDocument()
    expect(screen.getByLabelText('Upper pitch')).toHaveAttribute('aria-invalid', 'true')
    expect(storedPorch(session)).toStrictEqual(mansardPorch())
    expect(session.canUndo()).toBe(false)
  })
})

describe('the Pitch and Upper pitch fields of a mansard porch, which each limit the other', () => {
  it('refuses a Pitch below the upper pitch with the same sentence and stores nothing', async () => {
    const { session } = renderPorch(mansardPorch())

    await typeInto('Pitch', String(PITCH_BELOW_THE_UPPER_DEGREES))

    expect(screen.getByText(UPPER_PITCH_SENTENCE)).toBeInTheDocument()
    expect(screen.getByLabelText('Pitch')).toHaveAttribute('aria-invalid', 'true')
    expect(storedPorch(session)).toStrictEqual(mansardPorch())
  })

  it('stores a refused Pitch when Enter is pressed after Upper pitch made it valid', async () => {
    const { session } = renderPorch(mansardPorch())
    await typeInto('Pitch', String(PITCH_BELOW_THE_UPPER_DEGREES))
    await typeInto('Upper pitch', String(UPPER_PITCH_BELOW_THAT_DEGREES))

    await pressEnterIn('Pitch')

    const roof = storedPorch(session)?.roof
    expectDegrees(roof?.pitch, PITCH_BELOW_THE_UPPER_DEGREES)
    expectDegrees(roof?.profile?.breaks[0]?.pitchAbove, UPPER_PITCH_BELOW_THAT_DEGREES)
    expect(screen.getByLabelText('Pitch')).not.toHaveAttribute('aria-invalid', 'true')
  })

  it('stores a refused Upper pitch when Enter is pressed after Pitch made it valid', async () => {
    const { session } = renderPorch(mansardPorch())
    await typeInto('Upper pitch', String(UPPER_PITCH_ABOVE_THE_LOWER_DEGREES))
    await typeInto('Pitch', String(PITCH_ABOVE_THAT_DEGREES))

    await pressEnterIn('Upper pitch')

    const roof = storedPorch(session)?.roof
    expectDegrees(roof?.pitch, PITCH_ABOVE_THAT_DEGREES)
    expectDegrees(roof?.profile?.breaks[0]?.pitchAbove, UPPER_PITCH_ABOVE_THE_LOWER_DEGREES)
    expect(screen.getByLabelText('Upper pitch')).not.toHaveAttribute('aria-invalid', 'true')
  })

  it('keeps a refused Pitch refused and sends nothing when Enter is pressed with no change elsewhere', async () => {
    const { session } = renderPorch(mansardPorch())
    await typeInto('Pitch', String(PITCH_BELOW_THE_UPPER_DEGREES))

    await pressEnterIn('Pitch')

    expect(screen.getByLabelText('Pitch')).toHaveAttribute('aria-invalid', 'true')
    expect(storedPorch(session)).toStrictEqual(mansardPorch())
    expect(session.canUndo()).toBe(false)
  })
})
