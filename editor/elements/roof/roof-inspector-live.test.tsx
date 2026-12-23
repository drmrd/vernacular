import { act, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ROOF_KIND_ID, type Roof } from '../../../core'
import { gambrelRoof } from '../../../core/roof/two-plane-roof-samples-test-support'
import { installFakeClock } from '../../plan/live-field-test-support'
import {
  chooseUnit,
  expectRefusal,
  press,
  sceneNodesFor,
  sceneNodesOf,
  textField,
  typeAndPause,
  typeThroughToTwelveHundred,
} from '../live-inspector-test-support'
import { parsePitch } from '../pitch-entry'
import {
  projectWithRoof,
  renderRoofInspector,
  ruleSentenceFor,
  storedRoof,
} from './roof-inspector-two-plane-test-support'

installFakeClock()

/** A two-plane roof with gable ends and eaves, so that each of the six fields shapes it. */
const STORED_ROOF = gambrelRoof({ overhang: 400 })
const ROOF_REF = { kind: ROOF_KIND_ID, id: STORED_ROOF.id }

function degrees(text: string): number {
  return parsePitch(text, 'metric')!
}

function withBreak(changes: { height?: number; pitchAbove?: number }): Partial<Roof> {
  const [first] = STORED_ROOF.profile!.breaks
  return { profile: { breaks: [{ ...first!, ...changes }] } }
}

interface LiveField {
  label: string
  text: string
  changed: Partial<Roof>
  next: string
}

const LIVE_FIELDS: LiveField[] = [
  { label: 'Pitch', text: '70', changed: { pitch: degrees('70') }, next: '50' },
  { label: 'Break height', text: '2.4', changed: withBreak({ height: 2400 }), next: '1.8' },
  {
    label: 'Upper pitch',
    text: '35',
    changed: withBreak({ pitchAbove: degrees('35') }),
    next: '20',
  },
  { label: 'Overhang', text: '0.6', changed: { overhang: 600 }, next: '0.7' },
  { label: 'Rake overhang', text: '0.5', changed: { rakeOverhang: 500 }, next: '0.2' },
  { label: 'Plate height', text: '3.2', changed: { plateHeight: 3200 }, next: '3.4' },
]

/** The roof inspector, with what the session shows and what it has committed. */
function renderLiveRoof(roof: Roof = STORED_ROOF) {
  const { session } = renderRoofInspector(roof)
  const shown = () => storedRoof(session.getProject())
  const committed = () => storedRoof(session.getCommittedProject())
  return { session, shown, committed }
}

/** A roof whose field has applied its first value and still has the edit open. */
async function roofWithOneValueApplied({ label, text, changed }: LiveField) {
  const scene = renderLiveRoof()
  const input = textField(label)
  const storedText = input.value
  await typeAndPause(input, text)
  expect(scene.shown()).toStrictEqual({ ...STORED_ROOF, ...changed })
  return { ...scene, input, storedText }
}

describe('the measure fields of the roof inspector while they are typed', () => {
  it.each(LIVE_FIELDS)(
    'show the typed $label in the plan and the scene after the pause, before it is committed',
    async (field) => {
      const { session, committed } = await roofWithOneValueApplied(field)

      const typed = projectWithRoof({ ...STORED_ROOF, ...field.changed })
      expect(sceneNodesFor(typed, ROOF_REF)).not.toStrictEqual(
        sceneNodesFor(projectWithRoof(STORED_ROOF), ROOF_REF),
      )
      expect(sceneNodesOf(session, ROOF_REF)).toStrictEqual(sceneNodesFor(typed, ROOF_REF))
      expect(committed()).toStrictEqual(STORED_ROOF)
    },
  )

  it.each(LIVE_FIELDS)(
    'record the values typed into $label as one undo step at Enter',
    async (field) => {
      const { session, input, shown, committed } = await roofWithOneValueApplied(field)
      await typeAndPause(input, field.next)

      await press('{Enter}')

      expect(committed()).toStrictEqual(shown())
      expect(committed()).not.toStrictEqual(STORED_ROOF)
      act(() => session.undo())
      expect(committed()).toStrictEqual(STORED_ROOF)
      expect(session.canUndo()).toBe(false)
    },
  )

  it.each(LIVE_FIELDS)('leave no step when Escape takes $label back', async (field) => {
    const { session, input, storedText, shown, committed } = await roofWithOneValueApplied(field)

    await press('{Escape}')

    expect(shown()).toStrictEqual(STORED_ROOF)
    expect(committed()).toStrictEqual(STORED_ROOF)
    expect(session.canUndo()).toBe(false)
    expect(input).toHaveValue(storedText)
  })

  it('commits an overhang typed through 1, 12, and 1200 mm once, as 1200 mm', async () => {
    const { session, shown, committed } = renderLiveRoof()
    await chooseUnit('Overhang', 'mm')

    await typeThroughToTwelveHundred(textField('Overhang'), () => shown()?.overhang)
    await press('{Enter}')

    expect(committed()).toStrictEqual({ ...STORED_ROOF, overhang: 1200 })
    act(() => session.undo())
    expect(committed()).toStrictEqual(STORED_ROOF)
    expect(session.canUndo()).toBe(false)
  })

  it('refuses a main pitch of 3 on the way to 35 and applies 35 as one step', async () => {
    const roof = { ...STORED_ROOF, ...withBreak({ pitchAbove: degrees('20') }) }
    const { session, shown, committed } = renderLiveRoof(roof)
    const input = textField('Pitch')

    await typeAndPause(input, '3')
    const sentence = ruleSentenceFor({ ...roof, pitch: degrees('3') })
    expectRefusal(input, sentence, 'status')
    expect(shown()).toStrictEqual(roof)

    await typeAndPause(input, '35')
    expect(shown()).toStrictEqual({ ...roof, pitch: degrees('35') })
    expect(screen.queryByText(sentence)).not.toBeInTheDocument()
    expect(committed()).toStrictEqual(roof)
    await press('{Enter}')

    expect(committed()).toStrictEqual({ ...roof, pitch: degrees('35') })
    act(() => session.undo())
    expect(committed()).toStrictEqual(roof)
    expect(session.canUndo()).toBe(false)
  })

  it('keeps the edit and the plan at the last accepted pitch when the next one is refused', async () => {
    const [pitchField] = LIVE_FIELDS
    const { session, input, shown, committed } = await roofWithOneValueApplied(pitchField!)
    const belowTheUpperPitch = '3'

    await typeAndPause(input, belowTheUpperPitch)
    const sentence = ruleSentenceFor({ ...STORED_ROOF, pitch: degrees(belowTheUpperPitch) })
    expectRefusal(input, sentence, 'status')
    await press('{Enter}')
    expectRefusal(input, sentence, 'alert')

    expect(shown()?.pitch).toBe(degrees('70'))
    expect(committed()).toStrictEqual(STORED_ROOF)
    await press('{Escape}')
    expect(shown()).toStrictEqual(STORED_ROOF)
    expect(session.canUndo()).toBe(false)
  })
})
