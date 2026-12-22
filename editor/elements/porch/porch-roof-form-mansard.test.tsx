import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  insideCornerPorch,
  wrapAroundPorch,
} from '../../../core/porch/porch-inside-corner-samples-test-support'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import {
  pressedRoofForms,
  renderPorchRefusingEveryChange,
  roofFormButton,
  roofFormButtonLabels,
} from './porch-roof-controls-test-support'
import { PORCH_REF, renderPorch, storedPorch } from './porch-inspector-test-support'

afterEach(cleanup)

const SELECTED = { id: PORCH_REF.id }
const UPPER_PITCH_SENTENCE = 'Upper pitch must be at least 0 and below Pitch'

/** What a press on Mansard stores on the sample porch, in a project whose period, modern, takes the unknown entry of the mansard presets. */
const SAMPLE_MANSARD_ROOF = {
  pitch: 2,
  overhang: 100,
  profile: { breaks: [{ height: 600, pitchAbove: 0.25 }] },
}
/** The plain porch roof of that period, which a press on Hip gives back. */
const SAMPLE_PLAIN_ROOF = { pitch: 0.2, overhang: 300 }

describe('the Mansard button of the porch inspector', () => {
  it('offers Mansard right after Hip on a rectangle porch', () => {
    renderPorch(samplePorch())

    expect(roofFormButtonLabels()).toStrictEqual(['Hip', 'Mansard', 'Gable', 'Shed'])
  })

  it('stores the mansard roof of the period and presses Mansard alone when it is pressed', async () => {
    const { session } = renderPorch(samplePorch())

    await userEvent.click(roofFormButton('Mansard'))

    expect(pressedRoofForms()).toStrictEqual(['Mansard'])
    expect(storedPorch(session)?.roof).toStrictEqual(SAMPLE_MANSARD_ROOF)
  })

  it('gives back Hip and the stored roof with no profile in one undo step', async () => {
    const { session } = renderPorch(samplePorch())

    await userEvent.click(roofFormButton('Mansard'))
    act(() => session.undo())

    expect(pressedRoofForms()).toStrictEqual(['Hip'])
    expect(storedPorch(session)).toStrictEqual(samplePorch())
    expect(storedPorch(session)?.roof).not.toHaveProperty('profile')
    expect(session.canUndo()).toBe(false)
  })

  it('stores the plain roof of the period with no profile when Hip is pressed after Mansard', async () => {
    const { session } = renderPorch(samplePorch())

    await userEvent.click(roofFormButton('Mansard'))
    await userEvent.click(roofFormButton('Hip'))

    expect(pressedRoofForms()).toStrictEqual(['Hip'])
    expect(storedPorch(session)?.roof).toStrictEqual(SAMPLE_PLAIN_ROOF)
  })

  it.each([
    ['the wrap-around porch', () => wrapAroundPorch(SELECTED)],
    ['the porch with an inside corner', () => insideCornerPorch(SELECTED)],
  ])('stores the profile when Mansard is pressed on %s', async (_name, porch) => {
    const { session } = renderPorch(porch())

    await userEvent.click(roofFormButton('Mansard'))

    expect(pressedRoofForms()).toStrictEqual(['Mansard'])
    expect(storedPorch(session)?.roof?.profile).toStrictEqual(SAMPLE_MANSARD_ROOF.profile)
  })

  it('pins that a press on the pressed Mansard sends nothing and keeps an edited roof', async () => {
    const edited = {
      pitch: 3,
      overhang: 60,
      profile: { breaks: [{ height: 800, pitchAbove: 0.25 }] },
    }
    const { session } = renderPorch(samplePorch({ roof: edited }))

    await userEvent.click(roofFormButton('Mansard'))

    expect(storedPorch(session)?.roof).toStrictEqual(edited)
    expect(session.canUndo()).toBe(false)
  })

  it('shows the sentence of the rule in an alert when the rules refuse the press', async () => {
    renderPorchRefusingEveryChange(samplePorch(), UPPER_PITCH_SENTENCE)

    await userEvent.click(roofFormButton('Mansard'))

    expect(screen.getByRole('alert')).toHaveTextContent(UPPER_PITCH_SENTENCE)
    expect(pressedRoofForms()).toStrictEqual(['Hip'])
  })
})
