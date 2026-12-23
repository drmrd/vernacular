import { act, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { checkedPorch, type Porch, type PorchRoof, type PorchSteps } from '../../../core'
import { porchWithFlightsOnTwoSides } from '../../../core/porch/porch-samples-test-support'
import { installFakeClock } from '../../plan/live-field-test-support'
import {
  expectRefusal,
  press,
  sceneNodesFor,
  sceneNodesOf,
  textField,
  typeAndPause,
} from '../live-inspector-test-support'
import { parsePitch } from '../pitch-entry'
import {
  porchWithOneValueApplied,
  renderLivePorch,
  type LivePorchField,
} from './porch-inspector-live-test-support'
import { GRADE_WITH_RISERS_MM, PORCH_REF, projectWithPorches } from './porch-inspector-test-support'
import { mansardPorch } from './porch-mansard-test-support'

installFakeClock()

const SECOND_FLIGHT_ID = 'side-steps'

/** A porch with a mansard roof and two flights, so that every roof and flight field is shown. */
function porchUnderTest(): Porch {
  return { ...mansardPorch(), steps: porchWithFlightsOnTwoSides().steps }
}

function degrees(text: string): number {
  return parsePitch(text, 'metric')!
}

function withRoof(changes: Partial<PorchRoof>) {
  return (porch: Porch): Porch => ({ ...porch, roof: { ...porch.roof!, ...changes } })
}

function withBreak(changes: { height?: number; pitchAbove?: number }) {
  return (porch: Porch): Porch => {
    const [first] = porch.roof!.profile!.breaks
    return withRoof({ profile: { breaks: [{ ...first!, ...changes }] } })(porch)
  }
}

function withSecondFlight(changes: Partial<PorchSteps>) {
  return (porch: Porch): Porch => ({
    ...porch,
    steps: porch.steps.map((flight) =>
      flight.id === SECOND_FLIGHT_ID ? { ...flight, ...changes } : flight,
    ),
  })
}

function secondFlightGroup() {
  const steps = screen.getByRole('group', { name: 'Steps' })
  return within(within(steps).getByRole('group', { name: 'East steps' }))
}

const ROOF_FIELDS: LivePorchField[] = [
  { label: 'Pitch', text: '60', changed: withRoof({ pitch: degrees('60') }), next: '55' },
  { label: 'Break height', text: '0.5', changed: withBreak({ height: 500 }), next: '0.4' },
  {
    label: 'Upper pitch',
    text: '20',
    changed: withBreak({ pitchAbove: degrees('20') }),
    next: '10',
  },
  { label: 'Overhang', text: '0.2', changed: withRoof({ overhang: 200 }), next: '0.3' },
]

const FLIGHT_FIELDS: LivePorchField[] = [
  {
    label: 'Position',
    scope: secondFlightGroup,
    text: '1',
    changed: withSecondFlight({ position: 1000 }),
    next: '1.4',
  },
  {
    label: 'Width',
    scope: secondFlightGroup,
    text: '1.5',
    changed: withSecondFlight({ width: 1500 }),
    next: '1.6',
  },
  {
    label: 'Tread depth',
    scope: secondFlightGroup,
    text: '0.3',
    changed: withSecondFlight({ treadDepth: 300 }),
    next: '0.32',
  },
]

const LIVE_FIELDS = [...ROOF_FIELDS, ...FLIGHT_FIELDS]

function sceneNodesWith(porch: Porch) {
  const project = projectWithPorches([porch], { gradeElevation: GRADE_WITH_RISERS_MM })
  return sceneNodesFor(project, PORCH_REF)
}

/** The sentence the porch rules give for the second flight at a position past its edge. */
function flightPastTheEndSentence(position: number): string {
  try {
    checkedPorch(withSecondFlight({ position })(porchUnderTest()))
  } catch (error) {
    if (error instanceof Error) return error.message
  }
  throw new Error('The porch rules accepted a flight that passes the end of its edge')
}

describe('the roof and flight fields of the porch inspector while they are typed', () => {
  it.each(LIVE_FIELDS)(
    'show the typed $label in the plan and the scene after the pause, before it is committed',
    async (field) => {
      const { session, committed } = await porchWithOneValueApplied(porchUnderTest, field)

      const typed = sceneNodesWith(field.changed(porchUnderTest()))
      expect(typed).not.toStrictEqual(sceneNodesWith(porchUnderTest()))
      expect(sceneNodesOf(session, PORCH_REF)).toStrictEqual(typed)
      expect(committed()).toStrictEqual(porchUnderTest())
    },
  )

  it.each(LIVE_FIELDS)(
    'record the values typed into $label as one undo step at Enter',
    async (field) => {
      const { session, input, shown, committed } = await porchWithOneValueApplied(
        porchUnderTest,
        field,
      )
      await typeAndPause(input, field.next)

      await press('{Enter}')

      expect(committed()).toStrictEqual(shown())
      expect(committed()).not.toStrictEqual(porchUnderTest())
      act(() => session.undo())
      expect(committed()).toStrictEqual(porchUnderTest())
      expect(session.canUndo()).toBe(false)
    },
  )

  it.each(LIVE_FIELDS)('leave no step when Escape takes $label back', async (field) => {
    const { session, input, storedText, shown, committed } = await porchWithOneValueApplied(
      porchUnderTest,
      field,
    )

    await press('{Escape}')

    expect(shown()).toStrictEqual(porchUnderTest())
    expect(committed()).toStrictEqual(porchUnderTest())
    expect(session.canUndo()).toBe(false)
    expect(input).toHaveValue(storedText)
  })

  it('keeps the edit and the plan at the last accepted position when the flight would pass its edge', async () => {
    const { session, shown, committed } = renderLivePorch(porchUnderTest())
    const input = textField('Position', secondFlightGroup())
    const sentence = flightPastTheEndSentence(2300)
    await typeAndPause(input, '1')

    await typeAndPause(input, '2.3')
    expectRefusal(input, sentence, 'status')
    await press('{Enter}')
    expectRefusal(input, sentence, 'alert')

    expect(shown()).toStrictEqual(withSecondFlight({ position: 1000 })(porchUnderTest()))
    expect(committed()).toStrictEqual(porchUnderTest())
    await press('{Escape}')
    expect(shown()).toStrictEqual(porchUnderTest())
    expect(session.canUndo()).toBe(false)
  })
})
