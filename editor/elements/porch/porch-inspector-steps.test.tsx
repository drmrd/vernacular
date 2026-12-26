import { describe, it, expect, afterEach } from 'vitest'
import { act, cleanup, screen, within } from '@testing-library/react'
import { checkedPorch, type Porch, type PorchSteps } from '../../../core'
import { clockwiseSampleOutline } from '../../../core/commands/handlers/porch-commands-test-support'
import {
  porchWithFlightsOnTwoSides,
  porchWithTwoFlightsOnOneSide,
  sampleFlight,
  samplePorch,
} from '../../../core/porch/porch-samples-test-support'
import {
  GRADE_WITH_RISERS_MM,
  enterLength,
  metersText,
  renderPorch,
  storedPorch,
} from './porch-inspector-test-support'

afterEach(cleanup)

const HIDDEN_DECK_NOTICE =
  'The deck is at or below the ground, so the ground hides it. Lower the ground level in the Site settings.'
const HIDDEN_DECK_WITH_STEPS_NOTICE = `${HIDDEN_DECK_NOTICE} The steps have no risers.`
const HALF_TURN_RADIANS = Math.PI
const NEW_POSITION_MM = 1000
const SECOND_NEW_POSITION_MM = 2500
const NEW_WIDTH_MM = 1500
const NEW_TREAD_DEPTH_MM = 300
const PAST_THE_END_POSITION_MM = 5900
const CLOCKWISE_SOUTH_POSITION_MM = 1000
const COUNTERCLOCKWISE_SOUTH_POSITION_MM = 5000
const CLOCKWISE_EAST_POSITION_MM = 800
const COUNTERCLOCKWISE_EAST_POSITION_MM = 1600
// Class names that keep text for assistive technology and take it off the screen.
const OFF_SCREEN_CLASSES = '[class*="visually-hidden"], [class*="sr-only"], [class*="__live"]'

interface FlightEdit {
  label: string
  key: keyof PorchSteps
  value: number
}

function stepsGroup() {
  return screen.getByRole('group', { name: 'Steps' })
}

function flightGroup(name: string) {
  return within(stepsGroup()).getByRole('group', { name })
}

function flightsOf(porch: Porch | undefined): PorchSteps[] {
  if (porch === undefined) throw new Error('The session stores no porch')
  return porch.steps
}

/** The sentence the porch rules give for a flight that would pass the end of its edge. */
function flightPastTheEndSentence(): string {
  const sample = samplePorch()
  const [flight] = sample.steps
  try {
    checkedPorch({
      ...sample,
      steps: flight ? [{ ...flight, position: PAST_THE_END_POSITION_MM }] : [],
    })
  } catch (error) {
    if (error instanceof Error) return error.message
  }
  throw new Error('The porch rules accepted a flight that passes the end of its edge')
}

describe('Porch inspector flight names on screen', () => {
  it.each<[string, () => Porch, string[]]>([
    ['on two sides', porchWithFlightsOnTwoSides, ['South steps', 'East steps']],
    ['that share a side', porchWithTwoFlightsOnOneSide, ['South steps 1', 'South steps 2']],
  ])(
    'shows the name of each flight over its fields, once for assistive technology, for flights %s',
    (_case, porch, names) => {
      renderPorch(porch())

      for (const name of names) {
        const group = flightGroup(name)
        const shown = within(group).getByText(name)
        expect(shown).toBeVisible()
        expect(shown.closest(OFF_SCREEN_CLASSES)).toBeNull()
        // The group already has this name, so the text is not read a second time.
        expect(shown).toHaveAttribute('aria-hidden', 'true')
        expect(shown.compareDocumentPosition(within(group).getByLabelText('Position'))).toBe(
          Node.DOCUMENT_POSITION_FOLLOWING,
        )
      }
    },
  )
})

describe('Porch inspector list of flights', () => {
  it('lists each flight in a group named by its side, inside the "Steps" group', () => {
    renderPorch(porchWithFlightsOnTwoSides())

    expect(flightGroup('South steps')).toBeInTheDocument()
    expect(flightGroup('East steps')).toBeInTheDocument()
  })

  it('shows the position, the width, and the tread depth of each flight', () => {
    const porch = porchWithFlightsOnTwoSides()
    renderPorch(porch)

    for (const flight of porch.steps) {
      const name = flight.edgeId === 'south' ? 'South steps' : 'East steps'
      const group = flightGroup(name)
      expect(within(group).getByLabelText('Position')).toHaveValue(metersText(flight.position))
      expect(within(group).getByLabelText('Width')).toHaveValue(metersText(flight.width))
      expect(within(group).getByLabelText('Tread depth')).toHaveValue(metersText(flight.treadDepth))
    }
  })

  it.each<[string, FlightEdit]>([
    ['position', { label: 'Position', key: 'position', value: NEW_POSITION_MM }],
    ['width', { label: 'Width', key: 'width', value: NEW_WIDTH_MM }],
    ['tread depth', { label: 'Tread depth', key: 'treadDepth', value: NEW_TREAD_DEPTH_MM }],
  ])(
    'dispatches the whole list with the %s of one flight only changed',
    async (_name, { label, key, value }) => {
      const porch = porchWithFlightsOnTwoSides()
      const { session } = renderPorch(porch)

      await enterLength(label, value, within(flightGroup('East steps')))

      expect(flightsOf(storedPorch(session))).toStrictEqual(
        porch.steps.map((flight) =>
          flight.id === 'side-steps' ? { ...flight, [key]: value } : flight,
        ),
      )
    },
  )

  it('undoes two position commits in a row in two steps, the first giving back the first commit', async () => {
    const { session } = renderPorch(samplePorch())

    await enterLength('Position', NEW_POSITION_MM)
    await enterLength('Position', SECOND_NEW_POSITION_MM)
    expect(flightsOf(storedPorch(session))[0]?.position).toBe(SECOND_NEW_POSITION_MM)
    act(() => session.undo())
    expect(flightsOf(storedPorch(session))[0]?.position).toBe(NEW_POSITION_MM)
    act(() => session.undo())

    expect(flightsOf(storedPorch(session))).toStrictEqual(samplePorch().steps)
    expect(session.canUndo()).toBe(false)
  })

  it('marks "Position" invalid, shows the rule\'s sentence, and leaves the porch as it was for a flight that would pass the end of its edge', async () => {
    const { session } = renderPorch(samplePorch())

    await enterLength('Position', PAST_THE_END_POSITION_MM)

    expect(screen.getByText(flightPastTheEndSentence())).toBeInTheDocument()
    expect(screen.getByLabelText('Position')).toHaveAttribute('aria-invalid', 'true')
    expect(storedPorch(session)).toStrictEqual(samplePorch())
    expect(session.canUndo()).toBe(false)
  })

  it("names the flights by the site's north bearing", () => {
    renderPorch(samplePorch(), {
      gradeElevation: GRADE_WITH_RISERS_MM,
      northBearing: HALF_TURN_RADIANS,
    })

    expect(flightGroup('North steps')).toBeInTheDocument()
    expect(
      within(stepsGroup()).queryByRole('group', { name: 'South steps' }),
    ).not.toBeInTheDocument()
  })
})

describe('Porch inspector hidden-deck notice', () => {
  it('shows the notice with a status role when the deck is at or below the ground', () => {
    renderPorch(samplePorch(), {})

    expect(screen.getByRole('status')).toHaveTextContent(HIDDEN_DECK_WITH_STEPS_NOTICE)
  })

  it('shows no notice when every flight has a riser', () => {
    renderPorch(samplePorch())

    expect(flightGroup('South steps')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByText(HIDDEN_DECK_WITH_STEPS_NOTICE)).not.toBeInTheDocument()
  })

  it('shows the notice without the sentence on risers for a porch with no steps', () => {
    renderPorch(samplePorch({ steps: [] }), {})

    expect(stepsGroup()).toBeInTheDocument()
    expect(screen.getByRole('status').textContent).toBe(HIDDEN_DECK_NOTICE)
  })
})

describe('Porch inspector list of flights on a porch stored clockwise', () => {
  function clockwisePorchWithTwoFlights(): Porch {
    return samplePorch({
      outline: clockwiseSampleOutline(),
      steps: [
        sampleFlight('front-steps', 'south', CLOCKWISE_SOUTH_POSITION_MM),
        sampleFlight('side-steps', 'east', CLOCKWISE_EAST_POSITION_MM),
      ],
    })
  }

  it('names each flight by its side and shows its position along the counterclockwise outline', () => {
    renderPorch(clockwisePorchWithTwoFlights())

    expect(within(flightGroup('South steps')).getByLabelText('Position')).toHaveValue(
      metersText(COUNTERCLOCKWISE_SOUTH_POSITION_MM),
    )
    expect(within(flightGroup('East steps')).getByLabelText('Position')).toHaveValue(
      metersText(COUNTERCLOCKWISE_EAST_POSITION_MM),
    )
  })

  it('leaves the other flight where it was when the width of one flight is edited', async () => {
    const { session } = renderPorch(clockwisePorchWithTwoFlights())

    await enterLength('Width', NEW_WIDTH_MM, within(flightGroup('East steps')))

    expect(flightsOf(storedPorch(session))).toStrictEqual([
      sampleFlight('front-steps', 'south', COUNTERCLOCKWISE_SOUTH_POSITION_MM),
      {
        ...sampleFlight('side-steps', 'east', COUNTERCLOCKWISE_EAST_POSITION_MM),
        width: NEW_WIDTH_MM,
      },
    ])
  })
})
