import { act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Porch, PorchSupports } from '../../../core'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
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
import {
  porchWithOneValueApplied,
  renderLivePorch,
  type LivePorchField,
} from './porch-inspector-live-test-support'
import { GRADE_WITH_RISERS_MM, PORCH_REF, projectWithPorches } from './porch-inspector-test-support'

installFakeClock()

const PIER_AND_BEAM_SENTENCE = 'Porch pier top is at or above the bottom of the porch beam'

/** The sample porch raised on piers, so that the pier width shapes it too. */
function porchOnPiers(): Porch {
  const sample = samplePorch()
  return { ...sample, supports: { ...sample.supports!, pierHeight: 300 } }
}

function withSupports(changes: Partial<PorchSupports>) {
  return (porch: Porch): Porch => ({ ...porch, supports: { ...porch.supports!, ...changes } })
}

const LIVE_FIELDS: LivePorchField[] = [
  {
    label: 'Deck drop',
    text: '0.6',
    changed: (porch) => ({ ...porch, deckDrop: 600 }),
    next: '0.7',
  },
  {
    label: 'Plate height',
    text: '2.9',
    changed: (porch) => ({ ...porch, plateHeight: 2900 }),
    next: '3',
  },
  { label: 'Column width', text: '0.2', changed: withSupports({ columnWidth: 200 }), next: '0.25' },
  {
    label: 'Largest spacing',
    text: '1.8',
    changed: withSupports({ maximumSpacing: 1800 }),
    next: '2',
  },
  { label: 'Pier height', text: '0.4', changed: withSupports({ pierHeight: 400 }), next: '0.5' },
  { label: 'Pier width', text: '0.4', changed: withSupports({ pierWidth: 400 }), next: '0.45' },
  {
    label: 'Railing height',
    text: '1',
    changed: (porch) => ({ ...porch, railing: { ...porch.railing!, height: 1000 } }),
    next: '1.1',
  },
]

function sceneNodesWith(porch: Porch) {
  const project = projectWithPorches([porch], { gradeElevation: GRADE_WITH_RISERS_MM })
  return sceneNodesFor(project, PORCH_REF)
}

describe('the deck, support, and railing fields of the porch inspector while they are typed', () => {
  it.each(LIVE_FIELDS)(
    'show the typed $label in the plan and the scene after the pause, before it is committed',
    async (field) => {
      const { session, committed } = await porchWithOneValueApplied(porchOnPiers, field)

      const typed = sceneNodesWith(field.changed(porchOnPiers()))
      expect(typed).not.toStrictEqual(sceneNodesWith(porchOnPiers()))
      expect(sceneNodesOf(session, PORCH_REF)).toStrictEqual(typed)
      expect(committed()).toStrictEqual(porchOnPiers())
    },
  )

  it.each(LIVE_FIELDS)(
    'record the values typed into $label as one undo step at Enter',
    async (field) => {
      const { session, input, shown, committed } = await porchWithOneValueApplied(
        porchOnPiers,
        field,
      )
      await typeAndPause(input, field.next)

      await press('{Enter}')

      expect(committed()).toStrictEqual(shown())
      expect(committed()).not.toStrictEqual(porchOnPiers())
      act(() => session.undo())
      expect(committed()).toStrictEqual(porchOnPiers())
      expect(session.canUndo()).toBe(false)
    },
  )

  it.each(LIVE_FIELDS)('leave no step when Escape takes $label back', async (field) => {
    const { session, input, storedText, shown, committed } = await porchWithOneValueApplied(
      porchOnPiers,
      field,
    )

    await press('{Escape}')

    expect(shown()).toStrictEqual(porchOnPiers())
    expect(committed()).toStrictEqual(porchOnPiers())
    expect(session.canUndo()).toBe(false)
    expect(input).toHaveValue(storedText)
  })

  it('commits a railing height typed through 1, 12, and 1200 mm once, as 1200 mm', async () => {
    const { session, shown, committed } = renderLivePorch(porchOnPiers())
    await chooseUnit('Railing height', 'mm')

    await typeThroughToTwelveHundred(textField('Railing height'), () => shown()?.railing?.height)
    await press('{Enter}')

    expect(committed()).toStrictEqual({
      ...porchOnPiers(),
      railing: { ...porchOnPiers().railing!, height: 1200 },
    })
    act(() => session.undo())
    expect(committed()).toStrictEqual(porchOnPiers())
    expect(session.canUndo()).toBe(false)
  })

  it('keeps the edit and the plan at the last accepted pier height when a pier above the beam is refused', async () => {
    const { session, shown, committed } = renderLivePorch(porchOnPiers())
    const input = textField('Pier height')
    const lastAccepted = withSupports({ pierHeight: 400 })(porchOnPiers())
    await typeAndPause(input, '0.4')

    await typeAndPause(input, '3')
    expectRefusal(input, PIER_AND_BEAM_SENTENCE, 'status')
    await press('{Enter}')
    expectRefusal(input, PIER_AND_BEAM_SENTENCE, 'alert')

    expect(shown()).toStrictEqual(lastAccepted)
    expect(committed()).toStrictEqual(porchOnPiers())
    await press('{Escape}')
    expect(shown()).toStrictEqual(porchOnPiers())
    expect(session.canUndo()).toBe(false)
  })
})
