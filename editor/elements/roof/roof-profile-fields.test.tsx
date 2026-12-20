import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { sampleRoof } from '../../../core/roof/roof-samples-test-support'
import {
  MANSARD_BREAK_HEIGHT_MM,
  MANSARD_UPPER_PITCH,
  mansardRoof,
} from '../../../core/roof/two-plane-roof-samples-test-support'
import { renderRoofInspector, storedRoof } from './roof-inspector-two-plane-test-support'

afterEach(cleanup)

const NEW_PITCH_DEGREES = '70'
const NEW_OVERHANG_METERS = '0.6'
const NEW_PLATE_HEIGHT_METERS = '3.2'
const NEW_PLATE_HEIGHT_MM = 3200

async function typeInto(label: string, text: string) {
  const user = userEvent.setup()
  const input = screen.getByLabelText(label)
  await user.clear(input)
  await user.type(input, `${text}{Enter}`)
}

describe('Roof inspector fields of a roof with no profile', () => {
  it('shows neither Break height nor Upper pitch', () => {
    renderRoofInspector(sampleRoof())

    expect(screen.queryByLabelText('Break height')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Upper pitch')).not.toBeInTheDocument()
  })
})

describe('Roof inspector edits of the other fields of a two-plane roof', () => {
  it.each([
    ['Pitch', NEW_PITCH_DEGREES],
    ['Overhang', NEW_OVERHANG_METERS],
    ['Plate height', NEW_PLATE_HEIGHT_METERS],
  ])('keep the break height and the pitch above it when %s changes', async (label, text) => {
    const { session } = renderRoofInspector(mansardRoof())

    await typeInto(label, text)

    expect(session.canUndo()).toBe(true)
    expect(storedRoof(session.getProject())?.profile).toEqual({
      breaks: [{ height: MANSARD_BREAK_HEIGHT_MM, pitchAbove: MANSARD_UPPER_PITCH }],
    })
  })

  it('change only the field that was edited', async () => {
    const { session } = renderRoofInspector(mansardRoof())

    await typeInto('Plate height', NEW_PLATE_HEIGHT_METERS)

    const stored = storedRoof(session.getProject())
    expect(stored?.plateHeight).toBe(NEW_PLATE_HEIGHT_MM)
    expect(stored?.overhang).toBe(mansardRoof().overhang)
    expect(stored?.pitch).toBe(mansardRoof().pitch)
  })

  it('keep the profile when the plate goes back to the wall height', async () => {
    const user = userEvent.setup()
    const { session } = renderRoofInspector(mansardRoof())

    await user.click(screen.getByRole('button', { name: 'Use wall height' }))

    const stored = storedRoof(session.getProject())
    expect(stored?.plateHeight).toBeUndefined()
    expect(stored?.profile).toEqual(mansardRoof().profile)
  })
})
