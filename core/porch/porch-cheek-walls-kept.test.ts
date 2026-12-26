import { describe, expect, it } from 'vitest'
import { setPorchSteps } from '../commands/handlers/porch-commands'
import {
  GROUND_FLOOR_ID,
  groundPorches,
  porchDispatcher,
  projectWithPorches,
} from '../commands/handlers/porch-commands-test-support'
import type { Porch, PorchCheekWalls, PorchSteps } from '../model/porch'
import { createPorch } from './create-porch'
import { clockwiseForm, sampleFlight, samplePorch } from './porch-samples-test-support'
import { stepsFittedTo } from './porch-steps-fit'
import { flightsSlidApart } from './porch-steps-slide'
import { outlineWithSouthLength } from './porch-steps-test-support'
import { woundStoredPorch } from './porch-winding'

const SLOPED_WALLS: PorchCheekWalls = { top: 'sloped', height: 200, thickness: 200 }
const LEVEL_WALLS: PorchCheekWalls = { top: 'level', height: 100, thickness: 150 }
const NARROWER_FLIGHT_MM = 1000
const SHORTER_SOUTH_LENGTH_MM = 3000

function walledFlight(id: string, position: number, cheekWalls: PorchCheekWalls): PorchSteps {
  return { ...sampleFlight(id, 'south', position), cheekWalls }
}

/** The sample porch with two walled flights on its south side. */
function porchWithTwoWalledFlights(): Porch {
  return samplePorch({
    steps: [
      walledFlight('sloped-steps', 1500, SLOPED_WALLS),
      walledFlight('level-steps', 4500, LEVEL_WALLS),
    ],
  })
}

/** The two flights of that porch as they are expected, at these positions along the south edge. */
function walledFlightsAt(sloped: number, level: number): PorchSteps[] {
  return [
    walledFlight('sloped-steps', sloped, SLOPED_WALLS),
    walledFlight('level-steps', level, LEVEL_WALLS),
  ]
}

describe('the cheek walls of a flight through the copies of a flight', () => {
  it('are kept when a porch is created with them', () => {
    const { outline, deckDrop } = samplePorch()
    const steps = walledFlightsAt(1500, 4500)

    const porch = createPorch({ edges: outline, deckDrop, steps })

    expect(porch.steps).toStrictEqual(walledFlightsAt(1500, 4500))
  })

  it('are kept by a new set of steps that changes the width of a flight', () => {
    const porch = porchWithTwoWalledFlights()
    const steps = walledFlightsAt(1500, 4500).map((flight) => ({
      ...flight,
      width: NARROWER_FLIGHT_MM,
    }))
    const project = projectWithPorches({ ground: [porch] })

    porchDispatcher(project).dispatch(setPorchSteps(GROUND_FLOOR_ID, porch.id, steps))

    expect(groundPorches(project)?.[0]?.steps).toStrictEqual(steps)
  })

  it('are kept when flights are fitted to a shorter edge', () => {
    const porch = porchWithTwoWalledFlights()
    const outline = outlineWithSouthLength(porch, SHORTER_SOUTH_LENGTH_MM)

    const steps = stepsFittedTo(porch, outline)

    expect(steps).toStrictEqual(walledFlightsAt(1200, 2400))
  })

  it('are kept when overlapping flights are slid apart', () => {
    const slid = flightsSlidApart(walledFlightsAt(2000, 2100), SHORTER_SOUTH_LENGTH_MM)

    expect(slid).toStrictEqual(walledFlightsAt(1200, 2400))
  })

  it('are kept when a porch that is stored clockwise is wound', () => {
    const wound = woundStoredPorch(clockwiseForm(porchWithTwoWalledFlights()))

    expect(wound.steps).toStrictEqual(walledFlightsAt(4500, 1500))
  })
})
