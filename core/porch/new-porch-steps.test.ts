import { describe, expect, it } from 'vitest'
import type { Porch, PorchEdgeKind, PorchSteps } from '../model/porch'
import { createPorch } from './create-porch'
import { NEW_PORCH_STEPS_TREAD_DEPTH_MM, NEW_PORCH_STEPS_WIDTH_MM } from './new-porch-steps'
import { checkedPorch } from './porch-rules'
import {
  clockwiseForm,
  porchWithNoRoomForAFlight,
  samplePorch,
  withStartingFlight,
} from './porch-samples-test-support'

const DECK_DROP_MM = 450
const SOUTH_EDGE_LENGTH_MM = 6000
const SLANTED_EDGE_INSET_MM = 2000
const SHORT_EDGE_MM = 1000

type Kinds = Partial<Record<'south' | 'east' | 'north' | 'west', PorchEdgeKind>>

/** A rectangle with no flights, counterclockwise from the south edge. Every edge is open unless named. */
function rectangle(width: number, depth: number, kinds: Kinds = {}): Porch {
  return createPorch({
    deckDrop: DECK_DROP_MM,
    edges: [
      { id: 'south', start: { x: 0, y: 0 }, kind: kinds.south },
      { id: 'east', start: { x: width, y: 0 }, kind: kinds.east },
      { id: 'north', start: { x: width, y: depth }, kind: kinds.north },
      { id: 'west', start: { x: 0, y: depth }, kind: kinds.west },
    ],
  })
}

function flight(id: string, edgeId: string, position: number): PorchSteps {
  return {
    id,
    edgeId,
    position,
    width: NEW_PORCH_STEPS_WIDTH_MM,
    treadDepth: NEW_PORCH_STEPS_TREAD_DEPTH_MM,
  }
}

function lastOf(steps: PorchSteps[] | undefined): PorchSteps {
  const added = steps?.at(-1)
  if (added === undefined) throw new Error('Expected a new flight')
  return added
}

describe('withNewPorchSteps at the starting place', () => {
  it('adds a flight at the middle of the longest open edge that holds no flight', () => {
    const porch = rectangle(SOUTH_EDGE_LENGTH_MM, 2400, { north: 'attached' })

    const added = lastOf(withStartingFlight(porch))

    expect(added.edgeId).toBe('south')
    expect(added.position).toBe(SOUTH_EDGE_LENGTH_MM / 2)
  })

  it('makes the flight 1200 wide with treads 280 deep', () => {
    const added = lastOf(withStartingFlight(rectangle(SOUTH_EDGE_LENGTH_MM, 2400)))

    expect(added.width).toBe(1200)
    expect(added.treadDepth).toBe(280)
  })

  it('keeps the flights the porch had, in order, and puts the new flight last', () => {
    const had = [flight('left', 'south', 1500), flight('right', 'south', 4500)]
    const porch = { ...samplePorch(), steps: had }

    const steps = withStartingFlight(porch)

    expect(steps).toHaveLength(3)
    expect(steps?.slice(0, 2)).toEqual(had)
    expect(lastOf(steps).edgeId).toBe('east')
  })

  it('skips an attached edge even when it is the longest', () => {
    const porch = createPorch({
      deckDrop: DECK_DROP_MM,
      edges: [
        { id: 'south', start: { x: 0, y: 0 }, kind: 'attached' },
        { id: 'east', start: { x: SOUTH_EDGE_LENGTH_MM + SLANTED_EDGE_INSET_MM, y: 0 } },
        { id: 'north', start: { x: SOUTH_EDGE_LENGTH_MM, y: 2400 } },
        { id: 'west', start: { x: SLANTED_EDGE_INSET_MM, y: 2400 } },
      ],
    })

    const added = lastOf(withStartingFlight(porch))

    expect(added.edgeId).toBe('north')
    expect(added.position).toBe((SOUTH_EDGE_LENGTH_MM - SLANTED_EDGE_INSET_MM) / 2)
  })

  it('starts beside a flight on an open edge when the stretch left there is as long as the longest free edge, the first edge in outline order winning', () => {
    const porch = samplePorch()

    const added = lastOf(withStartingFlight(porch))

    expect(porch.steps.map((steps) => steps.edgeId)).toEqual(['south'])
    expect(added.edgeId).toBe('south')
    expect(added.position).toBe(1200)
  })

  it('gives the first edge in outline order when two free edges are equally long', () => {
    const added = lastOf(withStartingFlight(rectangle(4000, 2400)))

    expect(added.edgeId).toBe('south')
  })

  it('picks the same edge for a porch that is stored clockwise', () => {
    const porch = rectangle(SOUTH_EDGE_LENGTH_MM, 2400, { north: 'attached' })

    const added = lastOf(withStartingFlight(clockwiseForm(porch)))

    expect(added.edgeId).toBe(lastOf(withStartingFlight(porch)).edgeId)
    expect(added.position).toBe(SOUTH_EDGE_LENGTH_MM / 2)
  })

  it('makes the flight as wide as the edge on an edge shorter than 1200', () => {
    const porch = rectangle(SHORT_EDGE_MM, 800, { north: 'attached' })

    const added = lastOf(withStartingFlight(porch))

    expect(added.edgeId).toBe('south')
    expect(added.width).toBe(SHORT_EDGE_MM)
    expect(added.position).toBe(SHORT_EDGE_MM / 2)
  })

  it('gives the new flight an id that no other flight of the porch has and that holds no colon', () => {
    const porch = samplePorch()

    const added = lastOf(withStartingFlight(porch))

    expect(porch.steps.map((steps) => steps.id)).not.toContain(added.id)
    expect(added.id).not.toBe('')
    expect(added.id).not.toContain(':')
  })

  it('returns steps that porchWithSteps accepts', () => {
    const porch = samplePorch()
    const steps = withStartingFlight(porch)
    if (steps === undefined) throw new Error('Expected steps')

    expect(() => checkedPorch({ ...porch, steps })).not.toThrow()
  })

  it('returns undefined when no open edge has room left for a flight', () => {
    expect(withStartingFlight(porchWithNoRoomForAFlight())).toBeUndefined()
  })

  it('does not write to the porch it receives', () => {
    const porch = samplePorch()
    const before = structuredClone(porch)

    withStartingFlight(porch)

    expect(porch).toEqual(before)
  })
})
