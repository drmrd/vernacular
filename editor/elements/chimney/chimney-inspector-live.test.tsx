import { describe, expect, it } from 'vitest'
import type { Chimney, Project } from '../../../core'
import { sampleRoof } from '../../../core/roof/roof-samples-test-support'
import { DEG_TO_RAD } from '../../plan/angles'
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
import { CHIMNEY_REF, projectWith, renderStackIn, stack } from './chimney-inspector-test-support'

installFakeClock()

const WIDTH_RULE_SENTENCE = 'Chimney width and depth must be greater than zero'

interface LiveField {
  label: string
  text: string
  changed: Partial<Chimney>
  next: string
}

const LIVE_FIELDS: LiveField[] = [
  { label: 'Width', text: '1.2', changed: { width: 1200 }, next: '1.4' },
  { label: 'Depth', text: '0.9', changed: { depth: 900 }, next: '1.1' },
  { label: 'Angle (deg)', text: '45', changed: { rotation: 45 * DEG_TO_RAD }, next: '30' },
  { label: 'Height above roof', text: '1.5', changed: { heightAboveRoof: 1500 }, next: '1.8' },
]

/** A project whose one stack stands under a roof, so its height above the roof shows. */
function projectUnderRoof(chimney: Chimney = stack()): Project {
  const project = projectWith([chimney])
  const [ground, ...others] = project.floors
  return { ...project, floors: [{ ...ground!, roofs: [sampleRoof()] }, ...others] }
}

/** The stack under a roof, with what the session shows and what it has committed. */
function renderStackUnderRoof() {
  const { session } = renderStackIn(projectUnderRoof())
  const shown = () => session.getProject().chimneys?.[0]
  const committed = () => session.getCommittedProject().chimneys?.[0]
  return { session, shown, committed }
}

/** A stack whose field has applied its first value and still has the edit open. */
async function stackWithOneValueApplied({ label, text, changed }: LiveField) {
  const scene = renderStackUnderRoof()
  const input = textField(label)
  const storedText = input.value
  await typeAndPause(input, text)
  expect(scene.shown()).toStrictEqual({ ...stack(), ...changed })
  return { ...scene, input, storedText }
}

describe('the measure fields of the chimney inspector while they are typed', () => {
  it.each(LIVE_FIELDS)(
    'show the typed $label in the plan and the scene after the pause, before it is committed',
    async (field) => {
      const { session, committed } = await stackWithOneValueApplied(field)

      const typed = projectUnderRoof({ ...stack(), ...field.changed })
      expect(sceneNodesFor(typed, CHIMNEY_REF)).not.toStrictEqual(
        sceneNodesFor(projectUnderRoof(), CHIMNEY_REF),
      )
      expect(sceneNodesOf(session, CHIMNEY_REF)).toStrictEqual(sceneNodesFor(typed, CHIMNEY_REF))
      expect(committed()).toStrictEqual(stack())
    },
  )

  it.each(LIVE_FIELDS)(
    'record the values typed into $label as one undo step at Enter',
    async (field) => {
      const { session, input, shown, committed } = await stackWithOneValueApplied(field)
      await typeAndPause(input, field.next)

      await press('{Enter}')

      expect(committed()).toStrictEqual(shown())
      expect(committed()).not.toStrictEqual(stack())
      session.undo()
      expect(committed()).toStrictEqual(stack())
      expect(session.canUndo()).toBe(false)
    },
  )

  it.each(LIVE_FIELDS)('leave no step when Escape takes $label back', async (field) => {
    const { session, input, storedText, shown, committed } = await stackWithOneValueApplied(field)

    await press('{Escape}')

    expect(shown()).toStrictEqual(stack())
    expect(committed()).toStrictEqual(stack())
    expect(session.canUndo()).toBe(false)
    expect(input).toHaveValue(storedText)
  })

  it('commits a width typed through 1, 12, and 1200 mm once, as 1200 mm', async () => {
    const { session, shown, committed } = renderStackUnderRoof()
    await chooseUnit('Width', 'mm')

    await typeThroughToTwelveHundred(textField('Width'), () => shown()?.width)
    await press('{Enter}')

    expect(committed()).toStrictEqual({ ...stack(), width: 1200 })
    session.undo()
    expect(committed()).toStrictEqual(stack())
    expect(session.canUndo()).toBe(false)
  })

  it('keeps the edit and the plan at the last accepted width when a width of 0 is refused', async () => {
    const { session, input, shown, committed } = await stackWithOneValueApplied(LIVE_FIELDS[0]!)

    await typeAndPause(input, '0')
    expectRefusal(input, WIDTH_RULE_SENTENCE, 'status')
    await press('{Enter}')
    expectRefusal(input, WIDTH_RULE_SENTENCE, 'alert')

    expect(shown()?.width).toBe(1200)
    expect(committed()).toStrictEqual(stack())
    await press('{Escape}')
    expect(shown()).toStrictEqual(stack())
    expect(session.canUndo()).toBe(false)
  })
})
