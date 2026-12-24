import { describe, expect, it } from 'vitest'
import { createFloor } from '../model/factories'
import type { Porch } from '../model/porch'
import {
  SAMPLE_PORCH_CONTEXT,
  sampleFlight,
  samplePorch,
} from '../porch/porch-samples-test-support'
import type { PorchFlight } from '../porch/porch-steps'
import { porchFlightPrimitives, porchStepPrimitives } from './porch-plan-lines'
import { porchSceneNode, type PorchSceneNode } from './porch-scene-node'

const FLOOR_ID = 'floor-1'
const SAMPLE_TREAD_COUNT = 3
const SOUTH_POSITION_MM = 3000
const WEST_POSITION_MM = 1200

const context = {
  floor: createFloor('Ground', {
    id: FLOOR_ID,
    elevation: SAMPLE_PORCH_CONTEXT.floor.elevation,
    defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
  }),
  gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation,
}

function nodeOf(porch: Porch): PorchSceneNode {
  return porchSceneNode(porch, context)
}

function nodeWithTwoFlights(): PorchSceneNode {
  return nodeOf(
    samplePorch({
      steps: [
        sampleFlight('front-steps', 'south', SOUTH_POSITION_MM),
        sampleFlight('side-steps', 'west', WEST_POSITION_MM),
      ],
    }),
  )
}

function firstFlightOf(node: PorchSceneNode): PorchFlight {
  const [flight] = node.flights
  if (flight === undefined) throw new Error('Expected a flight')
  return flight
}

describe('the plan shapes of one flight of porch steps', () => {
  it('are the shapes the plan of the porch draws for that flight, flight after flight', () => {
    const node = nodeWithTwoFlights()

    expect(node.flights).toHaveLength(2)
    expect(porchStepPrimitives(node)).toEqual(
      node.flights.flatMap((flight) => porchFlightPrimitives(flight)),
    )
  })

  it('are a polygon for each tread, then the shaft of the arrow, then its arrowhead', () => {
    const flight = firstFlightOf(nodeWithTwoFlights())

    const primitives = porchFlightPrimitives(flight)

    expect(flight.treads).toHaveLength(SAMPLE_TREAD_COUNT)
    expect(primitives.map((primitive) => primitive.shape)).toEqual([
      ...flight.treads.map(() => 'polygon'),
      'polyline',
      'polyline',
    ])
    expect(primitives.slice(0, SAMPLE_TREAD_COUNT).map((primitive) => primitive.points)).toEqual(
      flight.treads.map((tread) => tread.corners),
    )
  })

  it('are nothing for a flight with no tread', () => {
    const flight = firstFlightOf(nodeWithTwoFlights())

    expect(porchFlightPrimitives({ ...flight, treads: [] })).toEqual([])
  })
})
