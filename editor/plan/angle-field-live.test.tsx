import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AngleField } from './angle-field'
import { DEG_TO_RAD } from './angles'
import {
  elapse,
  fieldOwner,
  installFakeClock,
  renderOwnedField,
  typingUser,
} from './live-field-test-support'
import { LIVE_ENTRY_PAUSE_MS } from './use-live-entry'

installFakeClock()

const STORED_ROTATION = 90 * DEG_TO_RAD
const STORED_TEXT = '90'
const TYPED_ROTATION = 45 * DEG_TO_RAD

/** A live angle field on 90 degrees unless told. */
function renderLiveAngleField(storedRotation = STORED_ROTATION) {
  const owner = fieldOwner<number>(storedRotation)
  renderOwnedField(owner, (rotation) => (
    <AngleField
      inputId="chimney-angle"
      rotation={rotation}
      onCommit={owner.send}
      liveEdit={owner.liveEdit}
    />
  ))
  const input = screen.getByRole('textbox', { name: 'Angle (deg)' })
  const user = typingUser()
  const retype = async (text: string) => {
    await user.clear(input)
    await user.type(input, text)
  }
  const sent = () => owner.send.mock.calls.map(([rotation]) => rotation)
  return { ...owner, input, user, retype, sent }
}

/** A live field that has applied 45 degrees and still has its edit open. */
async function fieldWithOneValueApplied() {
  const field = renderLiveAngleField()
  await field.retype('45')
  elapse(LIVE_ENTRY_PAUSE_MS)
  expect(field.sent()).toEqual([TYPED_ROTATION])
  return field
}

describe('a live angle field while its value is typed', () => {
  it('sends the angle once the typing has paused, and not before', async () => {
    const field = renderLiveAngleField()

    await field.retype('45')
    elapse(LIVE_ENTRY_PAUSE_MS - 1)
    expect(field.sent()).toEqual([])
    elapse(1)

    expect(field.sent()).toEqual([TYPED_ROTATION])
    expect(field.liveEdit.commit).not.toHaveBeenCalled()
  })

  it('leaves the text as typed while the angle follows it', async () => {
    const field = renderLiveAngleField()

    await field.retype('30.456')
    elapse(LIVE_ENTRY_PAUSE_MS)

    expect(field.current()).toBe(30.456 * DEG_TO_RAD)
    expect(field.input).toHaveValue('30.456')
  })

  it('gives back the exact stored angle when its shown text is typed again', async () => {
    const finerThanShown = 30.456 * DEG_TO_RAD
    const shownText = '30.46'
    const field = renderLiveAngleField(finerThanShown)
    expect(field.input).toHaveValue(shownText)
    await field.retype('45')
    elapse(LIVE_ENTRY_PAUSE_MS)
    expect(field.current()).toBe(TYPED_ROTATION)

    await field.retype(shownText)
    elapse(LIVE_ENTRY_PAUSE_MS)

    expect(field.current()).toBe(finerThanShown)
  })

  it('sends nothing when the shown text of a finer stored angle is typed again', async () => {
    const field = renderLiveAngleField(30.456 * DEG_TO_RAD)

    await field.retype('30.46')
    elapse(LIVE_ENTRY_PAUSE_MS)
    await field.user.keyboard('{Enter}')

    expect(field.sent()).toEqual([])
  })

  it('says nothing and sends nothing more for a text that is no angle yet', async () => {
    const field = await fieldWithOneValueApplied()

    await field.retype('-')
    elapse(LIVE_ENTRY_PAUSE_MS)

    expect(field.sent()).toEqual([TYPED_ROTATION])
    expect(field.input).not.toHaveAttribute('aria-invalid', 'true')
  })
})

describe('Enter and blur in a live angle field', () => {
  it.each([
    { ending: 'Enter', key: '{Enter}' },
    { ending: 'a blur', key: '{Tab}' },
  ])('applies a held-back angle on $ending, then commits once', async ({ key }) => {
    const field = renderLiveAngleField()
    await field.retype('45')

    await field.user.keyboard(key)

    expect(field.sent()).toEqual([TYPED_ROTATION])
    expect(field.liveEdit.commit).toHaveBeenCalledTimes(1)
    expect(field.send.mock.invocationCallOrder[0]).toBeLessThan(
      field.liveEdit.commit.mock.invocationCallOrder[0]!,
    )
  })

  it('commits an angle that the pause has applied, without sending it again', async () => {
    const field = await fieldWithOneValueApplied()

    await field.user.keyboard('{Enter}')
    await field.user.tab()

    expect(field.sent()).toEqual([TYPED_ROTATION])
    expect(field.liveEdit.commit).toHaveBeenCalledTimes(1)
  })
})

describe('Escape in a live angle field', () => {
  it('cancels the edit, shows the stored angle, and keeps focus', async () => {
    const field = await fieldWithOneValueApplied()

    await field.user.keyboard('{Escape}')

    expect(field.liveEdit.cancel).toHaveBeenCalledTimes(1)
    expect(field.liveEdit.commit).not.toHaveBeenCalled()
    expect(field.input).toHaveValue(STORED_TEXT)
    expect(field.input).toHaveFocus()
  })
})
