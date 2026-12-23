import { describe, it, expect, afterEach } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { typeInto } from '../field-entry-test-support'
import { enterLength, metersText, renderPorch, storedPorch } from './porch-inspector-test-support'
import {
  MANSARD_BREAK_HEIGHT_MM,
  MANSARD_UPPER_PITCH,
  comesAfter,
  mansardPorch,
  storedBreak,
} from './porch-mansard-test-support'

afterEach(cleanup)

const NEW_BREAK_HEIGHT_MM = 800
const SECOND_BREAK_HEIGHT_MM = 1000
const NEW_PITCH_DEGREES = 60
const NEW_OVERHANG_MM = 100
const BREAK_HEIGHT_SENTENCE = 'The break height must be above 0'

describe('the Break height field of the porch inspector', () => {
  it('is absent for a porch roof with no profile', () => {
    renderPorch(samplePorch())

    expect(screen.queryByLabelText('Break height')).not.toBeInTheDocument()
  })

  it('shows the stored break height between Pitch and Overhang for a mansard porch', () => {
    renderPorch(mansardPorch())

    expect(screen.getByLabelText('Break height')).toHaveValue(metersText(MANSARD_BREAK_HEIGHT_MM))
    expect(comesAfter('Break height', 'Pitch')).toBe(true)
    expect(comesAfter('Overhang', 'Break height')).toBe(true)
  })

  it('stores the new break height with the rest of the roof unchanged, in one undo step', async () => {
    const { session } = renderPorch(mansardPorch())

    await enterLength('Break height', NEW_BREAK_HEIGHT_MM)

    expect(storedPorch(session)?.roof).toStrictEqual({
      pitch: 3,
      overhang: 60,
      profile: { breaks: [{ height: NEW_BREAK_HEIGHT_MM, pitchAbove: MANSARD_UPPER_PITCH }] },
    })
    act(() => session.undo())
    expect(storedBreak(session)?.height).toBe(MANSARD_BREAK_HEIGHT_MM)
    expect(session.canUndo()).toBe(false)
  })

  it('undoes two break height edits in a row in two steps, the first giving back the first edit', async () => {
    const { session } = renderPorch(mansardPorch())

    await enterLength('Break height', NEW_BREAK_HEIGHT_MM)
    await enterLength('Break height', SECOND_BREAK_HEIGHT_MM)
    expect(storedBreak(session)?.height).toBe(SECOND_BREAK_HEIGHT_MM)
    act(() => session.undo())
    expect(storedBreak(session)?.height).toBe(NEW_BREAK_HEIGHT_MM)
    act(() => session.undo())

    expect(storedBreak(session)?.height).toBe(MANSARD_BREAK_HEIGHT_MM)
    expect(session.canUndo()).toBe(false)
  })

  it('refuses a break height of 0 with the sentence of the porch rules and stores nothing', async () => {
    const { session } = renderPorch(mansardPorch())

    await typeInto('Break height', '0')

    expect(screen.getByText(BREAK_HEIGHT_SENTENCE)).toBeInTheDocument()
    expect(screen.getByLabelText('Break height')).toHaveAttribute('aria-invalid', 'true')
    expect(storedPorch(session)).toStrictEqual(mansardPorch())
    expect(session.canUndo()).toBe(false)
  })
})

describe('the Pitch and Overhang edits of a mansard porch', () => {
  it('keep the profile when Pitch changes, in one undo step', async () => {
    const { session } = renderPorch(mansardPorch())

    await typeInto('Pitch', String(NEW_PITCH_DEGREES))

    const roof = storedPorch(session)?.roof
    expect(roof?.pitch).toBeCloseTo(Math.tan((NEW_PITCH_DEGREES * Math.PI) / 180), 10)
    expect(roof?.profile).toStrictEqual(mansardPorch().roof?.profile)
    act(() => session.undo())
    expect(storedPorch(session)).toStrictEqual(mansardPorch())
    expect(session.canUndo()).toBe(false)
  })

  it('keep the profile when Overhang changes, in one undo step', async () => {
    const { session } = renderPorch(mansardPorch())

    await enterLength('Overhang', NEW_OVERHANG_MM)

    const roof = storedPorch(session)?.roof
    expect(roof?.overhang).toBe(NEW_OVERHANG_MM)
    expect(roof?.profile).toStrictEqual(mansardPorch().roof?.profile)
    act(() => session.undo())
    expect(storedPorch(session)).toStrictEqual(mansardPorch())
    expect(session.canUndo()).toBe(false)
  })
})
