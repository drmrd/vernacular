import { describe, expect, it } from 'vitest'
import {
  porchDispatcher,
  projectWithPorches,
} from '../commands/handlers/porch-commands-test-support'
import { setPorchOutlineAndSteps } from '../commands/handlers/porch-commands'
import { GROUND_FLOOR_ID } from '../commands/handlers/roof-commands-test-support'
import type { Porch, PorchEdge, PorchSteps } from '../model/porch'
import type { Point, Project } from '../model/types'
import { porchArmPlacement } from './porch-arm'
import { flightFittedTo } from './porch-flight-span'
import { houseWalls } from './porch-placement-across-a-corner-test-support'
import { acceptedPorch } from './porch-rules'
import {
  clockwiseForm,
  porchWithAMasonryAndAPlainFlight,
  sampleFlight,
  samplePorch,
} from './porch-samples-test-support'
import { stepsFittedTo } from './porch-steps-fit'
import { flightsSlidApart } from './porch-steps-slide'
import { outlineWithSouthLength } from './porch-steps-test-support'
import { woundStoredPorch } from './porch-winding'

function flightsOf(porch: Porch): [PorchSteps, PorchSteps] {
  const [first, second] = porch.steps
  if (!first || !second) throw new Error('The porch has two flights')
  return [first, second]
}

/** The two flights as they are expected, each at its new position along its edge. */
function movedTo(porch: Porch, masonryPosition: number, plainPosition: number): PorchSteps[] {
  const [masonry, plain] = flightsOf(porch)
  return [
    { ...masonry, position: masonryPosition },
    { ...plain, position: plainPosition },
  ]
}

describe('the material of a flight through the fitting of flights', () => {
  it('is kept when flights are fitted to a shorter edge', () => {
    const porch = porchWithAMasonryAndAPlainFlight()

    const steps = stepsFittedTo(porch, outlineWithSouthLength(porch, 3000))

    expect(steps).toStrictEqual(movedTo(porch, 1200, 2400))
  })

  it('is kept when overlapping flights are slid apart', () => {
    const porch = porchWithAMasonryAndAPlainFlight()

    const slid = flightsSlidApart(movedTo(porch, 2000, 2100), 3000)

    expect(slid).toStrictEqual(movedTo(porch, 1200, 2400))
  })

  it.each([
    { fit: 'moved back onto', length: 1500, fitted: { position: 900 } },
    { fit: 'narrowed to', length: 800, fitted: { position: 400, width: 800 } },
  ])('is kept when a flight is $fit a short edge', ({ length, fitted }) => {
    const flights = flightsOf(porchWithAMasonryAndAPlainFlight())

    const results = flights.map((flight) => flightFittedTo(flight, length))

    expect(results).toStrictEqual(flights.map((flight) => ({ ...flight, ...fitted })))
  })

  it.each([
    { reader: 'woundStoredPorch', read: woundStoredPorch },
    { reader: 'acceptedPorch', read: acceptedPorch },
  ])('is kept when $reader winds a porch that is stored clockwise', ({ read }) => {
    const porch = porchWithAMasonryAndAPlainFlight()

    const wound = read(clockwiseForm(porch))

    expect(wound?.steps).toStrictEqual(movedTo(porch, 4500, 1500))
    expect(wound?.deckMaterial).toBe('masonry')
  })
})

const ARM_PORCH_ID = 'porch-front'

/** A porch 8000 long and 2000 deep on the south face (y = 0) of the house, on a masonry deck. */
function frontPorch(): Porch {
  const outline: PorchEdge[] = [
    { id: 'south', start: { x: 0, y: -2000 }, kind: 'open' },
    { id: 'east', start: { x: 8000, y: -2000 }, kind: 'open' },
    { id: 'north', start: { x: 8000, y: 0 }, kind: 'attached' },
    { id: 'west', start: { x: 0, y: 0 }, kind: 'open' },
  ]
  const steps = [
    { ...sampleFlight('masonry-steps', 'south', 1500), material: 'masonry' },
    sampleFlight('plain-steps', 'south', 6500),
  ]
  return samplePorch({ id: ARM_PORCH_ID, outline, steps, deckMaterial: 'masonry' })
}

/** An entry bay x in [3000, 5000] that reaches 1500 south of the porch, between the flights. */
const ENTRY_BAY: Point[] = [
  { x: 3000, y: -3500 },
  { x: 5000, y: -3500 },
  { x: 5000, y: -1000 },
  { x: 3000, y: -1000 },
]

function houseWithPorch(porch: Porch): Project {
  const project = projectWithPorches({ ground: [porch] })
  const [floor] = project.floors
  if (floor === undefined) throw new Error('The project has a ground floor')
  floor.walls = houseWalls({})
  return project
}

function edgeIdStartingAt(outline: readonly PorchEdge[], x: number): string {
  const found = outline.find((edge) => edge.start.x === x && edge.start.y === -2000)
  if (found === undefined) throw new Error(`No edge starts at (${x}, -2000)`)
  return found.id
}

describe('the material of a flight through an arm that splits its edge', () => {
  it('is kept by the placement and by the command that stores it', () => {
    const porch = frontPorch()
    const [masonry, plain] = flightsOf(porch)
    const project = houseWithPorch(porch)
    const target = { floorId: GROUND_FLOOR_ID, porchId: ARM_PORCH_ID }

    const placement = porchArmPlacement(project, target, ENTRY_BAY)
    if (!('outline' in placement)) throw new Error(`Refused: ${placement.refusal}`)
    porchDispatcher(project).dispatch(
      setPorchOutlineAndSteps(GROUND_FLOOR_ID, ARM_PORCH_ID, placement),
    )

    const onTheirParts = [
      { ...masonry, edgeId: edgeIdStartingAt(placement.outline, 0), position: 1500 },
      { ...plain, edgeId: edgeIdStartingAt(placement.outline, 5000), position: 1500 },
    ]
    expect(placement.steps).toStrictEqual(onTheirParts)
    const stored = project.floors[0]?.porches?.[0]
    expect(stored?.steps).toStrictEqual(onTheirParts)
    expect(stored?.deckMaterial).toBe('masonry')
  })
})
