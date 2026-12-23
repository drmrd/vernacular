import { describe, expect, it } from 'vitest'
import { elapse, installFakeClock } from './live-field-test-support'
import { renderLiveLengthField, STORED_TEXT } from './length-field-live-test-support'
import { LIVE_ENTRY_PAUSE_MS } from './use-live-entry'

installFakeClock()

const ALMOST_THE_PAUSE = LIVE_ENTRY_PAUSE_MS - 1

describe('a live length field while its value is typed', () => {
  it('sends the value once the typing has paused, and not before', async () => {
    const { retype, sent, liveEdit } = renderLiveLengthField()

    await retype('1.2')
    elapse(ALMOST_THE_PAUSE)
    expect(sent()).toEqual([])
    elapse(1)

    expect(sent()).toEqual([1200])
    expect(liveEdit.commit).not.toHaveBeenCalled()
  })

  it('sends only the value that stands after the pause, not the ones typed on the way', async () => {
    const { retype, sent } = renderLiveLengthField()

    await retype('2.75')
    elapse(LIVE_ENTRY_PAUSE_MS)

    expect(sent()).toEqual([2750])
  })

  it('starts the pause again at each keystroke', async () => {
    const { input, user, retype, sent } = renderLiveLengthField()

    await retype('1')
    elapse(ALMOST_THE_PAUSE)
    await user.type(input, '.5')
    elapse(ALMOST_THE_PAUSE)
    expect(sent()).toEqual([])
    elapse(1)

    expect(sent()).toEqual([1500])
  })

  it('leaves the text as typed while the value follows it, so that more can be typed', async () => {
    const { input, user, retype, sent } = renderLiveLengthField()
    expect(input).toHaveValue(STORED_TEXT)

    await retype('2.0')
    elapse(LIVE_ENTRY_PAUSE_MS)
    expect(input).toHaveValue('2.0')
    await user.type(input, '5')
    elapse(LIVE_ENTRY_PAUSE_MS)

    expect(input).toHaveValue('2.05')
    expect(sent()).toEqual([2000, 2050])
  })

  it('gives back the exact stored length when its shown text is typed again', async () => {
    const finerThanShown = 804.8
    const shownText = '0.805'
    const { input, retype, current } = renderLiveLengthField(finerThanShown)
    expect(input).toHaveValue(shownText)
    await retype('1.2')
    elapse(LIVE_ENTRY_PAUSE_MS)
    expect(current()).toBe(1200)

    await retype(shownText)
    elapse(LIVE_ENTRY_PAUSE_MS)

    expect(current()).toBe(finerThanShown)
  })
})
