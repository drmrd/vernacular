import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MAXIMUM_ROOF_PITCH, type DispatchOutcome } from '../../core'
import {
  elapse,
  fieldOwner,
  installFakeClock,
  renderOwnedField,
  typingUser,
} from '../plan/live-field-test-support'
import { APPLIED_OUTCOME, rejectedOutcome } from '../plan/rejected-outcome-test-support'
import { LIVE_ENTRY_PAUSE_MS } from '../plan/use-live-entry'
import { pitchHint, pitchRangeMessage } from './pitch-entry'
import { PitchField } from './pitch-field'

installFakeClock()

const STORED_PITCH = 0.5
const STORED_TEXT = '6'
const REFUSED_PITCH = 0.25
const REFUSAL_SENTENCE = 'The upper pitch must be less steep than the main pitch.'
const BEYOND_THE_RANGE = `${MAXIMUM_ROOF_PITCH * 12 + 1}`

const answer = (pitch: number): DispatchOutcome =>
  pitch === REFUSED_PITCH
    ? rejectedOutcome({ rule: 'roof/upper-pitch', message: REFUSAL_SENTENCE, detail: null })
    : APPLIED_OUTCOME

/** A live imperial pitch field on 6 in 12 unless told, whose owner refuses 3 in 12. */
function renderLivePitchField(storedPitch = STORED_PITCH) {
  const owner = fieldOwner<number>(storedPitch, answer)
  renderOwnedField(owner, (pitch) => (
    <PitchField
      inputId="roof-pitch-sample"
      label="Pitch"
      pitch={pitch}
      units="imperial"
      onCommitPitch={owner.send}
      liveEdit={owner.liveEdit}
    />
  ))
  const input = screen.getByRole('textbox', { name: 'Pitch' })
  const user = typingUser()
  const retype = async (text: string) => {
    await user.clear(input)
    await user.type(input, text)
  }
  const sent = () => owner.send.mock.calls.map(([pitch]) => pitch)
  return { ...owner, input, user, retype, sent }
}

/** A live field that has applied 9 in 12 and still has its edit open. */
async function fieldWithOneValueApplied() {
  const field = renderLivePitchField()
  await field.retype('9')
  elapse(LIVE_ENTRY_PAUSE_MS)
  expect(field.sent()).toEqual([0.75])
  return field
}

describe('a live pitch field while its value is typed', () => {
  it('sends the value once the typing has paused, and not before', async () => {
    const field = renderLivePitchField()

    await field.retype('9')
    elapse(LIVE_ENTRY_PAUSE_MS - 1)
    expect(field.sent()).toEqual([])
    elapse(1)

    expect(field.sent()).toEqual([0.75])
    expect(field.liveEdit.commit).not.toHaveBeenCalled()
  })

  it('leaves the text as typed while the pitch follows it', async () => {
    const field = renderLivePitchField()

    await field.retype('9.0')
    elapse(LIVE_ENTRY_PAUSE_MS)

    expect(field.current()).toBe(0.75)
    expect(field.input).toHaveValue('9.0')
  })

  it('gives back the exact stored pitch when its shown text is typed again', async () => {
    const finerThanShown = 6.001 / 12
    const field = renderLivePitchField(finerThanShown)
    expect(field.input).toHaveValue(STORED_TEXT)
    await field.retype('9')
    elapse(LIVE_ENTRY_PAUSE_MS)
    expect(field.current()).toBe(0.75)

    await field.retype(STORED_TEXT)
    elapse(LIVE_ENTRY_PAUSE_MS)

    expect(field.current()).toBe(finerThanShown)
  })

  it('sends nothing when the shown text of a finer stored pitch is typed again', async () => {
    const field = renderLivePitchField(6.001 / 12)

    await field.retype(STORED_TEXT)
    elapse(LIVE_ENTRY_PAUSE_MS)
    await field.user.keyboard('{Enter}')

    expect(field.sent()).toEqual([])
  })

  it('says nothing and sends nothing more for an emptied field', async () => {
    const field = await fieldWithOneValueApplied()

    await field.user.clear(field.input)
    elapse(LIVE_ENTRY_PAUSE_MS)

    expect(field.sent()).toEqual([0.75])
    expect(field.input).not.toHaveAttribute('aria-invalid')
  })

  it('shows the range sentence as a status for a value out of range', async () => {
    const field = await fieldWithOneValueApplied()

    await field.retype(BEYOND_THE_RANGE)
    elapse(LIVE_ENTRY_PAUSE_MS)

    expect(screen.getByRole('status')).toHaveTextContent(pitchRangeMessage('imperial'))
    expect(field.input).toHaveAttribute('aria-invalid', 'true')
    expect(field.sent()).toEqual([0.75])
    expect(field.liveEdit.commit).not.toHaveBeenCalled()
  })

  it('shows the sentence of a rule that refuses the pitch as a status', async () => {
    const field = await fieldWithOneValueApplied()

    await field.retype('3')
    elapse(LIVE_ENTRY_PAUSE_MS)

    expect(screen.getByRole('status')).toHaveTextContent(REFUSAL_SENTENCE)
    expect(field.input).toHaveAttribute('aria-invalid', 'true')
    expect(field.current()).toBe(0.75)
  })
})

describe('Enter and blur in a live pitch field', () => {
  it.each([
    { ending: 'Enter', key: '{Enter}' },
    { ending: 'a blur', key: '{Tab}' },
  ])('applies a held-back value on $ending, then commits once', async ({ key }) => {
    const field = renderLivePitchField()
    await field.retype('9')

    await field.user.keyboard(key)

    expect(field.sent()).toEqual([0.75])
    expect(field.liveEdit.commit).toHaveBeenCalledTimes(1)
    expect(field.send.mock.invocationCallOrder[0]).toBeLessThan(
      field.liveEdit.commit.mock.invocationCallOrder[0]!,
    )
  })

  it('shows the range sentence as an alert on Enter and keeps the edit open', async () => {
    const field = await fieldWithOneValueApplied()

    await field.retype(`${BEYOND_THE_RANGE}{Enter}`)

    expect(screen.getByRole('alert')).toHaveTextContent(pitchRangeMessage('imperial'))
    expect(field.input).toHaveValue(BEYOND_THE_RANGE)
    expect(field.liveEdit.commit).not.toHaveBeenCalled()
  })
})

describe('a ratio in a live pitch field', () => {
  it('says nothing while 6/ is typed, and sends the pitch once 6/12 stands', async () => {
    const field = renderLivePitchField(0.75)
    await field.retype('6/')
    elapse(LIVE_ENTRY_PAUSE_MS)
    expect(field.sent()).toEqual([])
    expect(field.input).not.toHaveAttribute('aria-invalid')

    await field.user.type(field.input, '12')
    elapse(LIVE_ENTRY_PAUSE_MS)

    expect(field.sent()).toEqual([STORED_PITCH])
    expect(field.input).toHaveValue('6/12')
  })

  it('says what to type when the field is left at 6/', async () => {
    const field = renderLivePitchField()
    await field.retype('6/')

    await field.user.tab()

    expect(screen.getByText(pitchHint('imperial'))).toBeInTheDocument()
    expect(field.sent()).toEqual([])
  })
})

describe('Escape in a live pitch field', () => {
  it('cancels the edit, shows the stored pitch, and keeps focus', async () => {
    const field = await fieldWithOneValueApplied()

    await field.user.keyboard('{Escape}')

    expect(field.liveEdit.cancel).toHaveBeenCalledTimes(1)
    expect(field.liveEdit.commit).not.toHaveBeenCalled()
    expect(field.input).toHaveValue(STORED_TEXT)
    expect(field.input).toHaveFocus()
  })
})
