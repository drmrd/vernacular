import { describe, it, expect, afterEach } from 'vitest'
import { act, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { sampleRoof } from '../../../core/roof/roof-samples-test-support'
import {
  MANSARD_BREAK_HEIGHT_MM,
  MANSARD_UPPER_PITCH,
  mansardRoof,
} from '../../../core/roof/two-plane-roof-samples-test-support'
import { typeInto } from '../field-entry-test-support'
import { formatPitch, parsePitchOrLevel, pitchHint, pitchOrLevelRangeMessage } from '../pitch-entry'
import {
  renderRoofInspector,
  ruleSentenceFor,
  storedRoof,
} from './roof-inspector-two-plane-test-support'

afterEach(cleanup)

const NEW_PITCH_DEGREES = '70'
const NEW_OVERHANG_METERS = '0.6'
const NEW_PLATE_HEIGHT_METERS = '3.2'
const NEW_PLATE_HEIGHT_MM = 3200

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

const BREAK_HEIGHT_METERS = '2'
const UPPER_PITCH_DEGREES = '26.6'
const NEW_BREAK_HEIGHT_METERS = '2.4'
const NEW_BREAK_HEIGHT_MM = 2400
const NEW_UPPER_PITCH_DEGREES = '30.0'
const UPPER_PITCH_ABOVE_THE_LOWER_DEGREES = '70'
const PITCH_BELOW_THE_UPPER_DEGREES = '20'
const BREAK_HEIGHT_ABOVE_THE_RIDGE_METERS = '20'
const BREAK_HEIGHT_ABOVE_THE_RIDGE_MM = 20000

type Session = ReturnType<typeof renderRoofInspector>['session']

function storedBreak(session: Session) {
  return storedRoof(session.getProject())?.profile?.breaks[0]
}

function tanOfDegrees(degrees: number | string): number {
  return Math.tan((Number(degrees) * Math.PI) / 180)
}

describe('Roof inspector fields of a two-plane roof', () => {
  it('shows Break height and Upper pitch with the values of the profile of the roof', () => {
    renderRoofInspector(mansardRoof())

    expect(screen.getByLabelText('Break height')).toHaveValue(BREAK_HEIGHT_METERS)
    expect(screen.getByLabelText('Upper pitch')).toHaveValue(UPPER_PITCH_DEGREES)
  })

  it('shows Upper pitch in the rise over 12 of an imperial project', () => {
    renderRoofInspector(mansardRoof(), { units: 'imperial' })

    expect(screen.getByLabelText('Upper pitch')).toHaveValue(
      formatPitch(MANSARD_UPPER_PITCH, 'imperial'),
    )
  })

  it('shows the fields after Pitch', () => {
    renderRoofInspector(mansardRoof())

    const pitch = screen.getByLabelText('Pitch')
    const breakHeight = screen.getByLabelText('Break height')
    const upperPitch = screen.getByLabelText('Upper pitch')
    expect(
      pitch.compareDocumentPosition(breakHeight) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(
      breakHeight.compareDocumentPosition(upperPitch) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })
})

describe('Roof inspector edits of Break height and Upper pitch', () => {
  it('sets the break height in one undo step and leaves the other values of the roof alone', async () => {
    const roof = mansardRoof()
    const { session } = renderRoofInspector(roof)

    await typeInto('Break height', NEW_BREAK_HEIGHT_METERS)

    expect(storedRoof(session.getProject())).toStrictEqual({
      ...roof,
      profile: { breaks: [{ height: NEW_BREAK_HEIGHT_MM, pitchAbove: MANSARD_UPPER_PITCH }] },
    })
    act(() => session.undo())
    expect(storedRoof(session.getProject())).toEqual(roof)
    expect(session.canUndo()).toBe(false)
  })

  it('sets the upper pitch in one undo step and leaves the other values of the roof alone', async () => {
    const roof = mansardRoof()
    const { session } = renderRoofInspector(roof)

    await typeInto('Upper pitch', NEW_UPPER_PITCH_DEGREES)

    const stored = storedRoof(session.getProject())
    expect(stored?.pitch).toBe(roof.pitch)
    expect(stored?.overhang).toBe(roof.overhang)
    expect(stored?.plateHeight).toBe(roof.plateHeight)
    expect(storedBreak(session)?.height).toBe(MANSARD_BREAK_HEIGHT_MM)
    expect(storedBreak(session)?.pitchAbove).toBeCloseTo(tanOfDegrees(NEW_UPPER_PITCH_DEGREES), 2)
    act(() => session.undo())
    expect(storedRoof(session.getProject())).toEqual(roof)
    expect(session.canUndo()).toBe(false)
  })

  it('stores a deck when the upper pitch is zero', async () => {
    const { session } = renderRoofInspector(mansardRoof())

    await typeInto('Upper pitch', '0')

    expect(storedBreak(session)).toEqual({ height: MANSARD_BREAK_HEIGHT_MM, pitchAbove: 0 })
    expect(screen.getByLabelText('Upper pitch')).not.toHaveAttribute('aria-invalid', 'true')
  })

  it('stores a deck when the upper pitch is zero rise in 12 of an imperial project', async () => {
    const { session } = renderRoofInspector(mansardRoof(), { units: 'imperial' })

    await typeInto('Upper pitch', '0')

    expect(storedBreak(session)?.pitchAbove).toBe(0)
  })

  it.each([
    { units: 'metric', text: '0.04' },
    { units: 'imperial', text: '0.004' },
  ] as const)(
    'stores a deck when the upper pitch typed in $units units prints as 0',
    async ({ units, text }) => {
      const typed = parsePitchOrLevel(text, units)
      expect(typed).toBeGreaterThan(0)
      expect(Number(formatPitch(typed ?? 0, units))).toBe(0)
      const { session } = renderRoofInspector(mansardRoof(), { units })

      await typeInto('Upper pitch', text)

      expect(storedBreak(session)).toEqual({ height: MANSARD_BREAK_HEIGHT_MM, pitchAbove: 0 })
    },
  )

  it('accepts a break height above the ridge, which leaves the roof with no upper planes', async () => {
    const { session } = renderRoofInspector(mansardRoof())

    await typeInto('Break height', BREAK_HEIGHT_ABOVE_THE_RIDGE_METERS)

    expect(storedBreak(session)?.height).toBe(BREAK_HEIGHT_ABOVE_THE_RIDGE_MM)
    expect(screen.getByLabelText('Break height')).not.toHaveAttribute('aria-invalid', 'true')
  })
})

describe('Roof inspector refusals of the fields of a two-plane roof', () => {
  const roof = mansardRoof()

  it.each([
    {
      label: 'Break height',
      text: '0',
      refused: { ...roof, profile: { breaks: [{ height: 0, pitchAbove: MANSARD_UPPER_PITCH }] } },
    },
    {
      label: 'Upper pitch',
      text: UPPER_PITCH_ABOVE_THE_LOWER_DEGREES,
      refused: {
        ...roof,
        profile: {
          breaks: [
            {
              height: MANSARD_BREAK_HEIGHT_MM,
              pitchAbove: tanOfDegrees(UPPER_PITCH_ABOVE_THE_LOWER_DEGREES),
            },
          ],
        },
      },
    },
    {
      label: 'Pitch',
      text: PITCH_BELOW_THE_UPPER_DEGREES,
      refused: { ...roof, pitch: tanOfDegrees(PITCH_BELOW_THE_UPPER_DEGREES) },
    },
  ])(
    'refuses $text in $label with the sentence of the roof rules and leaves the roof as it was',
    async ({ label, text, refused }) => {
      const { session } = renderRoofInspector(roof)

      await typeInto(label, text)

      expect(screen.getByText(ruleSentenceFor(refused))).toBeInTheDocument()
      expect(screen.getByLabelText(label)).toHaveAttribute('aria-invalid', 'true')
      expect(storedRoof(session.getProject())).toEqual(roof)
      expect(session.canUndo()).toBe(false)
    },
  )

  it.each(['-1', 'abc'])(
    'refuses %s in Upper pitch and leaves the roof as it was',
    async (text) => {
      const { session } = renderRoofInspector(roof)

      await typeInto('Upper pitch', text)

      expect(screen.getByLabelText('Upper pitch')).toHaveAttribute('aria-invalid', 'true')
      expect(storedRoof(session.getProject())).toEqual(roof)
      expect(session.canUndo()).toBe(false)
    },
  )

  it('says the range that Upper pitch takes, 0 included, for -1', async () => {
    renderRoofInspector(roof)

    await typeInto('Upper pitch', '-1')

    expect(screen.getByText(pitchOrLevelRangeMessage('metric'))).toBeInTheDocument()
  })

  it('says what to type in Upper pitch for abc', async () => {
    renderRoofInspector(roof)

    await typeInto('Upper pitch', 'abc')

    expect(screen.getByText(pitchHint('metric'))).toBeInTheDocument()
  })
})

describe('Roof inspector fields after an undo', () => {
  it.each([
    { label: 'Break height', text: NEW_BREAK_HEIGHT_METERS, original: BREAK_HEIGHT_METERS },
    { label: 'Upper pitch', text: NEW_UPPER_PITCH_DEGREES, original: UPPER_PITCH_DEGREES },
  ])('show the value of the roof again in $label', async ({ label, text, original }) => {
    const { session } = renderRoofInspector(mansardRoof())
    await typeInto(label, text)
    expect(screen.getByLabelText(label)).toHaveValue(text)

    act(() => session.undo())

    expect(screen.getByLabelText(label)).toHaveValue(original)
  })
})
