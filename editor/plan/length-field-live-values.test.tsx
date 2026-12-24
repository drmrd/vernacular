import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_METRIC_PREFERENCES } from '../../core'
import {
  elapse,
  fieldOwner,
  installFakeClock,
  renderOwnedField,
  typingUser,
} from './live-field-test-support'
import { LengthField } from './length-field'
import { renderLiveLengthField } from './length-field-live-test-support'
import { LIVE_ENTRY_PAUSE_MS } from './use-live-entry'

installFakeClock()

const UNPARSEABLE_HINT = 'Enter a number, or a length such as 2.4 m or 8 ft 6 in.'

/** A live field that has applied 1.2 m, so that what follows is typed in the middle of an edit. */
async function fieldWithOneValueApplied() {
  const field = renderLiveLengthField()
  await field.retype('1.2')
  elapse(LIVE_ENTRY_PAUSE_MS)
  expect(field.sent()).toEqual([1200])
  return field
}

function expectNoMessage(input: HTMLElement) {
  expect(screen.queryByText(UNPARSEABLE_HINT)).not.toBeInTheDocument()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(input).not.toHaveAttribute('aria-invalid')
}

describe('a live length field with a text that is not yet a value', () => {
  it.each([
    { what: 'a number that ends at its point', text: '3.' },
    { what: 'feet followed by inches with no mark', text: "5' 6" },
  ])('sends nothing more and says nothing for $what', async ({ text }) => {
    const { input, retype, sent } = await fieldWithOneValueApplied()

    await retype(text)
    elapse(LIVE_ENTRY_PAUSE_MS)

    expect(sent()).toEqual([1200])
    expect(input).toHaveValue(text)
    expectNoMessage(input)
  })

  it('sends nothing more and says nothing for an emptied field', async () => {
    const { input, user, sent } = await fieldWithOneValueApplied()

    await user.clear(input)
    elapse(LIVE_ENTRY_PAUSE_MS)

    expect(sent()).toEqual([1200])
    expect(input).toHaveValue('')
    expectNoMessage(input)
  })
})

describe('a live length field with the value it sent last', () => {
  it.each(['1.20', '1.2 ', '1.2 m', '1200 mm'])(
    'does not send it again, typed as "%s"',
    async (text) => {
      const { retype, sent } = await fieldWithOneValueApplied()

      await retype(text)
      elapse(LIVE_ENTRY_PAUSE_MS)

      expect(sent()).toEqual([1200])
    },
  )
})

describe('a live length field during a text composition', () => {
  it('applies nothing until the composition ends', async () => {
    const { input, sent } = await fieldWithOneValueApplied()

    fireEvent.compositionStart(input)
    fireEvent.change(input, { target: { value: '1.5' } })
    elapse(LIVE_ENTRY_PAUSE_MS)
    expect(sent()).toEqual([1200])
    fireEvent.compositionEnd(input)
    elapse(LIVE_ENTRY_PAUSE_MS)

    expect(sent()).toEqual([1200, 1500])
  })
})

// Shown as "2.7", which reads as another number than the stored one.
const FINE_MM = 2700.4
const ROUNDING_MM = 5e-13
const SMALL_CHANGE_MM = 1e-6

/**
 * A live field on 2700.4 mm that has applied 3.1 m, over an owner that works its value out from
 * other numbers: what it gives back is off from what it was sent in the last digits.
 */
async function fieldThatReadsBackRounded() {
  const owner = fieldOwner<number>(FINE_MM)
  renderOwnedField(owner, (valueMm) => (
    <LengthField
      inputId="story-height"
      label="Story height"
      valueMm={valueMm === FINE_MM ? valueMm : valueMm + ROUNDING_MM}
      preferences={DEFAULT_METRIC_PREFERENCES}
      onCommitMm={owner.send}
      liveEdit={owner.liveEdit}
    />
  ))
  const input = screen.getByRole('textbox', { name: 'Story height' })
  const user = typingUser()
  const retype = async (text: string) => {
    await user.clear(input)
    await user.type(input, text)
    elapse(LIVE_ENTRY_PAUSE_MS)
  }
  await retype('3.1')
  const sent = () => owner.send.mock.calls.map(([mm]) => mm)
  return { ...owner, retype, sent }
}

describe('a live length field whose value reads back off by rounding', () => {
  it('restores the value from before the edit when its text is typed again', async () => {
    const { retype, sent } = await fieldThatReadsBackRounded()

    await retype('2.7')

    expect(sent()).toEqual([3100, FINE_MM])
  })

  it('still goes on from a value that was changed elsewhere by a little', async () => {
    const { retype, sent, changeElsewhere } = await fieldThatReadsBackRounded()

    changeElsewhere(3100 + SMALL_CHANGE_MM)
    await retype('2.7')

    expect(sent()).toEqual([3100, 2700])
  })
})
