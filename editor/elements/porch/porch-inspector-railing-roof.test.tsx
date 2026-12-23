import { describe, it, expect, afterEach } from 'vitest'
import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  MAXIMUM_ROOF_OVERHANG_MM,
  checkedPorch,
  porchParametersOf,
  type Porch,
  type PorchRoof,
} from '../../../core'
import {
  porchWithoutRailing,
  porchWithoutRoof,
  samplePorch,
} from '../../../core/porch/porch-samples-test-support'
import { formatPitch } from '../pitch-entry'
import {
  GRADE_WITH_RISERS_MM,
  enterLength,
  metersText,
  renderPorch,
  storedPorch,
} from './porch-inspector-test-support'

afterEach(cleanup)

const STARTING_RAILING_HEIGHT_MM = 900
const STARTING_ROOF_PITCH = 0.2
const STARTING_ROOF_OVERHANG_MM = 300
const NEW_RAILING_HEIGHT_MM = 1100
const NEW_OVERHANG_MM = 600
const NEW_PITCH_DEGREES = 30
const NEW_PITCH = Math.tan(Math.PI / 6)
const SECOND_PITCH_DEGREES = 20
const SECOND_PITCH = Math.tan(Math.PI / 9)

function sampleRoof(): PorchRoof {
  const { roof } = samplePorch()
  if (!roof) throw new Error('The sample porch has no roof')
  return roof
}

function railingGroup() {
  return screen.getByRole('group', { name: 'Railing' })
}

function railingBox() {
  return within(railingGroup()).getByRole('checkbox', { name: 'Railing' })
}

function roofGroup() {
  return screen.getByRole('group', { name: 'Roof' })
}

function roofBox() {
  return within(roofGroup()).getByRole('checkbox', { name: 'Roof' })
}

async function enterPitch(degrees: number) {
  const user = userEvent.setup()
  const input = screen.getByLabelText('Pitch')
  await user.clear(input)
  await user.type(input, `${degrees}{Enter}`)
}

/** The sentence the porch rules give for an overhang above the maximum. */
function overhangRuleSentence(): string {
  try {
    checkedPorch({
      ...samplePorch(),
      roof: { ...sampleRoof(), overhang: MAXIMUM_ROOF_OVERHANG_MM + 1 },
    })
  } catch (error) {
    if (error instanceof Error) return error.message
  }
  throw new Error('The porch rules accepted an overhang above the maximum')
}

function withRoof(roof: PorchRoof): Porch {
  return { ...samplePorch(), roof }
}

describe('Porch inspector railing group', () => {
  it('shows the railing height of a porch with a railing, and no field for a porch with none', () => {
    renderPorch(samplePorch())
    expect(railingBox()).toBeChecked()
    expect(within(railingGroup()).getByLabelText('Railing height')).toHaveValue(
      metersText(STARTING_RAILING_HEIGHT_MM),
    )
    cleanup()

    renderPorch(porchWithoutRailing())

    expect(railingBox()).not.toBeChecked()
    expect(within(railingGroup()).queryByLabelText('Railing height')).not.toBeInTheDocument()
  })

  it('turns the railing on at 900 and off again, each in one undo step', async () => {
    const user = userEvent.setup()
    const turnedOn = renderPorch(porchWithoutRailing())

    await user.click(railingBox())

    expect(storedPorch(turnedOn.session)?.railing).toStrictEqual({
      height: STARTING_RAILING_HEIGHT_MM,
    })
    expect(railingBox()).toBeChecked()
    act(() => turnedOn.session.undo())
    const afterUndo = storedPorch(turnedOn.session)
    expect(afterUndo && 'railing' in afterUndo).toBe(false)
    expect(turnedOn.session.canUndo()).toBe(false)
    cleanup()

    const turnedOff = renderPorch(samplePorch())
    await user.click(railingBox())

    const afterOff = storedPorch(turnedOff.session)
    expect(afterOff && 'railing' in afterOff).toBe(false)
    expect(railingBox()).not.toBeChecked()
    act(() => turnedOff.session.undo())
    expect(storedPorch(turnedOff.session)?.railing).toStrictEqual(samplePorch().railing)
    expect(turnedOff.session.canUndo()).toBe(false)
  })

  it('dispatches the stored parameters with the railing height only changed', async () => {
    const { session } = renderPorch(samplePorch())

    await enterLength('Railing height', NEW_RAILING_HEIGHT_MM)

    const stored = storedPorch(session)
    expect(stored && porchParametersOf(stored)).toStrictEqual(
      porchParametersOf({ ...samplePorch(), railing: { height: NEW_RAILING_HEIGHT_MM } }),
    )
  })
})

describe('Porch inspector roof group', () => {
  it('shows the pitch as the roof inspector shows it', () => {
    renderPorch(samplePorch(), { units: 'imperial', gradeElevation: GRADE_WITH_RISERS_MM })

    expect(within(roofGroup()).getByLabelText('Pitch')).toHaveValue(
      formatPitch(sampleRoof().pitch, 'imperial'),
    )
  })

  it('dispatches the stored parameters with the pitch only changed', async () => {
    const { session } = renderPorch(samplePorch())

    await enterPitch(NEW_PITCH_DEGREES)

    const stored = storedPorch(session)
    expect(stored && porchParametersOf(stored)).toStrictEqual(
      porchParametersOf(withRoof({ ...sampleRoof(), pitch: NEW_PITCH })),
    )
  })

  it('dispatches the stored parameters with the overhang only changed', async () => {
    const { session } = renderPorch(samplePorch())

    await enterLength('Overhang', NEW_OVERHANG_MM)

    const stored = storedPorch(session)
    expect(stored && porchParametersOf(stored)).toStrictEqual(
      porchParametersOf(withRoof({ ...sampleRoof(), overhang: NEW_OVERHANG_MM })),
    )
  })

  it('undoes two pitch commits in a row in two steps, the first giving back the first commit', async () => {
    const { session } = renderPorch(samplePorch())

    await enterPitch(NEW_PITCH_DEGREES)
    await enterPitch(SECOND_PITCH_DEGREES)
    expect(storedPorch(session)?.roof?.pitch).toBeCloseTo(SECOND_PITCH, 10)
    act(() => session.undo())
    expect(storedPorch(session)?.roof?.pitch).toBeCloseTo(NEW_PITCH, 10)
    act(() => session.undo())

    expect(storedPorch(session)?.roof?.pitch).toBe(sampleRoof().pitch)
    expect(session.canUndo()).toBe(false)
  })

  it('turns the roof on at a pitch of 0.2 with an overhang of 300, and off again, each in one undo step', async () => {
    const user = userEvent.setup()
    const turnedOn = renderPorch(porchWithoutRoof())

    await user.click(roofBox())

    expect(storedPorch(turnedOn.session)?.roof).toStrictEqual({
      pitch: STARTING_ROOF_PITCH,
      overhang: STARTING_ROOF_OVERHANG_MM,
    })
    expect(roofBox()).toBeChecked()
    act(() => turnedOn.session.undo())
    const afterUndo = storedPorch(turnedOn.session)
    expect(afterUndo && 'roof' in afterUndo).toBe(false)
    expect(turnedOn.session.canUndo()).toBe(false)
    cleanup()

    const turnedOff = renderPorch(samplePorch())
    await user.click(roofBox())

    const afterOff = storedPorch(turnedOff.session)
    expect(afterOff && 'roof' in afterOff).toBe(false)
    expect(roofBox()).not.toBeChecked()
    act(() => turnedOff.session.undo())
    expect(storedPorch(turnedOff.session)?.roof).toStrictEqual(sampleRoof())
    expect(turnedOff.session.canUndo()).toBe(false)
  })

  it('shows no roof field for a porch with no roof', () => {
    renderPorch(porchWithoutRoof())

    expect(roofBox()).not.toBeChecked()
    expect(within(roofGroup()).queryByLabelText('Pitch')).not.toBeInTheDocument()
    expect(within(roofGroup()).queryByLabelText('Overhang')).not.toBeInTheDocument()
  })

  it('marks "Overhang" invalid, shows the rule\'s sentence, and leaves the porch as it was for an overhang above the maximum', async () => {
    const { session } = renderPorch(samplePorch())

    await enterLength('Overhang', MAXIMUM_ROOF_OVERHANG_MM + NEW_OVERHANG_MM)

    expect(screen.getByText(overhangRuleSentence())).toBeInTheDocument()
    expect(screen.getByLabelText('Overhang')).toHaveAttribute('aria-invalid', 'true')
    expect(storedPorch(session)?.roof).toStrictEqual(sampleRoof())
    expect(session.canUndo()).toBe(false)
  })
})
