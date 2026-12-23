import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { elapse, installFakeClock } from './live-field-test-support'
import { REFUSAL_SENTENCE, renderLiveLengthField } from './length-field-live-test-support'
import { LIVE_ENTRY_PAUSE_MS } from './use-live-entry'

installFakeClock()

const UNPARSEABLE_HINT = 'Enter a number, or a length such as 2.4 m or 8 ft 6 in.'
// The owner of the test field refuses a width of 50 mm.
const REFUSED_TEXT = '0.05'

/** A live field that has applied 1.2 m and then had a refused value typed, with the pause over. */
async function fieldWithARefusedValue() {
  const field = renderLiveLengthField()
  await field.retype('1.2')
  elapse(LIVE_ENTRY_PAUSE_MS)
  await field.retype(REFUSED_TEXT)
  elapse(LIVE_ENTRY_PAUSE_MS)
  return field
}

function expectNoMessage(input: HTMLElement) {
  expect(screen.queryByText(REFUSAL_SENTENCE)).not.toBeInTheDocument()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(input).not.toHaveAttribute('aria-invalid')
}

describe('a live length field whose value is refused while it is typed', () => {
  it('says why as a status, marks the field, and keeps the last accepted value', async () => {
    const field = await fieldWithARefusedValue()

    expect(screen.getByRole('status')).toHaveTextContent(REFUSAL_SENTENCE)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(field.input).toHaveAttribute('aria-invalid', 'true')
    expect(field.input).toHaveAccessibleDescription(REFUSAL_SENTENCE)
    expect(field.input).toHaveValue(REFUSED_TEXT)
    expect(field.input).toHaveFocus()
    expect(field.current()).toBe(1200)
    expect(field.liveEdit.commit).not.toHaveBeenCalled()
  })

  it('takes the message back at the next accepted value', async () => {
    const field = await fieldWithARefusedValue()
    expect(screen.getByRole('status')).toHaveTextContent(REFUSAL_SENTENCE)

    await field.retype('1.5')
    elapse(LIVE_ENTRY_PAUSE_MS)

    expectNoMessage(field.input)
    expect(field.current()).toBe(1500)
  })

  it('takes the message back on Escape, with the edit', async () => {
    const field = await fieldWithARefusedValue()
    expect(screen.getByRole('status')).toHaveTextContent(REFUSAL_SENTENCE)

    await field.user.keyboard('{Escape}')

    expect(field.liveEdit.cancel).toHaveBeenCalledTimes(1)
    expectNoMessage(field.input)
    expect(field.input).toHaveValue('0.9')
  })

  it('takes the message back when the value changes from elsewhere', async () => {
    const field = await fieldWithARefusedValue()
    expect(screen.getByRole('status')).toHaveTextContent(REFUSAL_SENTENCE)

    field.changeElsewhere(2000)

    expectNoMessage(field.input)
  })
})

describe('Enter on a refused value of a live length field', () => {
  it('says why as an alert and keeps the edit open, so that Escape still undoes it', async () => {
    const field = await fieldWithARefusedValue()

    await field.user.keyboard('{Enter}')

    expect(screen.getByRole('alert')).toHaveTextContent(REFUSAL_SENTENCE)
    expect(field.input).toHaveAttribute('aria-invalid', 'true')
    expect(field.input).toHaveValue(REFUSED_TEXT)
    expect(field.input).toHaveFocus()
    expect(field.liveEdit.commit).not.toHaveBeenCalled()
    await field.user.keyboard('{Escape}')
    expect(field.liveEdit.cancel).toHaveBeenCalledTimes(1)
  })

  it('does the same for a value that the pause had not applied yet', async () => {
    const field = renderLiveLengthField()

    await field.retype(`${REFUSED_TEXT}{Enter}`)

    expect(screen.getByRole('alert')).toHaveTextContent(REFUSAL_SENTENCE)
    expect(field.liveEdit.commit).not.toHaveBeenCalled()
  })

  it('says that an unreadable text is no length, and does not commit', async () => {
    const field = renderLiveLengthField()
    await field.retype('1.2')
    elapse(LIVE_ENTRY_PAUSE_MS)
    expect(field.sent()).toEqual([1200])

    await field.retype('twelve{Enter}')

    expect(screen.getByText(UNPARSEABLE_HINT)).toBeInTheDocument()
    expect(field.input).toHaveAttribute('aria-invalid', 'true')
    expect(field.input).toHaveValue('twelve')
    expect(field.liveEdit.commit).not.toHaveBeenCalled()
  })
})

describe('a blur of a live length field with a text it cannot apply', () => {
  it('commits the last accepted value and keeps a refused text marked', async () => {
    const field = await fieldWithARefusedValue()

    await field.user.tab()

    expect(field.liveEdit.commit).toHaveBeenCalledTimes(1)
    expect(field.current()).toBe(1200)
    expect(field.input).toHaveValue(REFUSED_TEXT)
    expect(screen.getByText(REFUSAL_SENTENCE)).toBeInTheDocument()
    expect(field.input).toHaveAttribute('aria-invalid', 'true')
  })

  it('commits the last accepted value when the refused one was still held back', async () => {
    const field = renderLiveLengthField()
    await field.retype('1.2')
    elapse(LIVE_ENTRY_PAUSE_MS)
    await field.retype(REFUSED_TEXT)

    await field.user.tab()

    expect(field.liveEdit.commit).toHaveBeenCalledTimes(1)
    expect(field.current()).toBe(1200)
    expect(field.input).toHaveValue(REFUSED_TEXT)
    expect(screen.getByText(REFUSAL_SENTENCE)).toBeInTheDocument()
  })

  it('commits the last accepted value and marks an unreadable text', async () => {
    const field = renderLiveLengthField()
    await field.retype('1.2')
    elapse(LIVE_ENTRY_PAUSE_MS)
    await field.retype('twelve')

    await field.user.tab()

    expect(field.liveEdit.commit).toHaveBeenCalledTimes(1)
    expect(field.current()).toBe(1200)
    expect(field.input).toHaveValue('twelve')
    expect(screen.getByText(UNPARSEABLE_HINT)).toBeInTheDocument()
    expect(field.input).toHaveAttribute('aria-invalid', 'true')
  })
})
