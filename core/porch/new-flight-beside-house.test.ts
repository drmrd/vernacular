import { describe, expect, it } from 'vitest'
import { southBay } from '../bay/bay-house-test-support'
import { EAST_STACK, SHALLOW } from '../commands/handlers/porch-steps-beside-house-test-support'
import { solidInTheWayOfNewSteps } from '../index'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import {
  attachedAlong,
  BESIDE,
  block,
  boxBay,
  contextOf,
  contextWith,
  flight,
  house,
  houseWithWing,
  IN_FRONT,
  NARROW_BESIDE,
  porchOf,
  type PorchSides,
} from './flight-beside-house-test-support'
import type { HouseSolidKind } from './house-solids'
import {
  hasRoomForNewFlight,
  startingFlightPlace,
  solidInTheWayOnEdge,
  startingFlightPoint,
  withNewPorchSteps,
  type NewFlightPlace,
} from './new-porch-steps'
import { freeOpenEdgeSegments, openEdgeAt } from './open-edge-at'
import type { PorchContext } from './porch-levels'
import { porchWithNoRoomForAFlight, SAMPLE_PORCH_CONTEXT } from './porch-samples-test-support'
import { woundStoredPorch } from './porch-winding'

const SNAP_RADIUS_MM = 60

/** The canted bay beside the east edge leaves the places 600 to 1049.93 of that edge free. */
const CANTED_BAY = contextOf(house([southBay()]))
/** Leaves no place on the east edge of the shallow porch, which is 1500 long. */
const DEEP_BAY = contextOf(house([boxBay({ depth: 900 })]))
/** Blocks the whole front edge of the porch in front, and neither of its sides. */
const WIDE_FRONT_BAY = contextOf(house([boxBay({ position: 4000, width: 5000, depth: 1500 })]))

/** The shallow porch whose only open edge is the east one. */
const EAST_ONLY = attachedAlong(porchOf(SHALLOW), 'south', 'west')

function addedPosition(
  porch: Porch,
  at: NewFlightPlace,
  context: PorchContext,
): number | undefined {
  return withNewPorchSteps(porch, at, context)?.at(-1)?.position
}

describe('adding a new flight of porch steps beside the house', () => {
  it.each([
    { label: 'moves a flight out of a bay', asked: 1400, place: 1049.93 },
    { label: 'leaves a flight that is clear of the bay', asked: 700, place: 700 },
  ])('$label', ({ asked, place }) => {
    const at = { edgeId: 'east', position: asked }

    expect(addedPosition(porchOf(BESIDE), at, CANTED_BAY)).toBeCloseTo(place, 2)
  })

  it('goes past a stretch that a flight and a bay together leave too short', () => {
    const near = flight('south', 750, { id: 'near', width: 300 })
    const bay = contextOf(house([boxBay({ position: 4000, depth: 1500 })]))

    const at = { edgeId: 'south', position: 1000 }

    expect(addedPosition(porchOf(IN_FRONT, [near]), at, bay)).toBeCloseTo(4575, 2)
  })

  it('has no room on an edge that the house leaves no free place', () => {
    const porch = woundStoredPorch(porchOf(SHALLOW))
    const east = porch.outline.find(({ id }) => id === 'east') as Porch['outline'][number]

    expect(withNewPorchSteps(porch, { edgeId: 'east', position: 750 }, DEEP_BAY)).toBeUndefined()
    expect(hasRoomForNewFlight(porch, east, DEEP_BAY)).toBe(false)
  })
})

describe('the last millimeter before an end of an edge, beside the house', () => {
  // Each solid comes 0.5 mm into the flight flush with that end; the second of a pair, 1.1 mm.
  it.each<{ label: string; sides: PorchSides; asked: number; place: number | undefined }>([
    { label: 'keeps the start', sides: [2100, 3000, -875.5, -75], asked: 1400, place: 600 },
    { label: 'loses the start', sides: [2100, 3000, -876.1, -75], asked: 1400, place: undefined },
    { label: 'keeps the far end', sides: [2100, 3000, -2075, -1274.5], asked: 700, place: 1400 },
    { label: 'loses it', sides: [2100, 3000, -2075, -1273.9], asked: 700, place: undefined },
  ])('$label', ({ sides, asked, place }) => {
    const at = { edgeId: 'east', position: asked }

    expect(addedPosition(porchOf(BESIDE), at, contextWith(block(sides)))).toBe(place)
  })
})

describe('the edges marked for a new flight beside the house', () => {
  it('leave out an edge with no free place', () => {
    const marked = freeOpenEdgeSegments(porchOf(SHALLOW), DEEP_BAY)

    expect(marked).toEqual([
      [
        { x: 0, y: -1575 },
        { x: 2000, y: -1575 },
      ],
      [
        { x: 0, y: -75 },
        { x: 0, y: -1575 },
      ],
    ])
  })

  it('run the whole length of an edge that is only partly free', () => {
    const porch = porchOf(BESIDE)

    expect(freeOpenEdgeSegments(porch, CANTED_BAY)).toEqual(freeOpenEdgeSegments(porch))
  })

  it('still take a pointer over the blocked part of an edge that is partly free', () => {
    const overTheBay = { x: 2000, y: -375 }

    const place = openEdgeAt(porchOf(BESIDE), overTheBay, SNAP_RADIUS_MM, CANTED_BAY)

    expect(place).toEqual({ edgeId: 'east', position: 1700 })
  })

  it('give a corner to the edge that has room when the house blocks the other', () => {
    const corner = { x: 7000, y: -1275 }

    const place = openEdgeAt(porchOf(IN_FRONT), corner, SNAP_RADIUS_MM, WIDE_FRONT_BAY)

    expect(place).toEqual({ edgeId: 'east', position: 0 })
  })
})

describe('the starting place of a new flight beside the house', () => {
  it('leaves a long edge that a bay blocks for the next longest', () => {
    const porch = porchOf(NARROW_BESIDE)
    const bay = contextOf(house([boxBay({ depth: 1500 })]))

    expect(startingFlightPlace(porch, bay)).toEqual({ edgeId: 'west', position: 1000 })
    expect(startingFlightPoint(porch, bay)).toEqual({ x: 800, y: -1075 })
  })

  it.each([
    { label: 'the earlier of two as long', bayAt: 4000, place: 1012.5 },
    { label: 'the longer, later one', bayAt: 3800, place: 4887.5 },
  ])('is the middle of the longest run of free places, $label', ({ bayAt, place }) => {
    const porch = porchOf(IN_FRONT)
    const bay = contextOf(house([boxBay({ position: bayAt, depth: 1500 })]))

    expect(startingFlightPlace(porch, bay)).toEqual({
      edgeId: 'south',
      position: expect.closeTo(place, 2) as number,
    })
    expect(startingFlightPoint(porch, bay)).toEqual<Point>({
      x: expect.closeTo(1000 + place, 2) as number,
      y: -1275,
    })
  })

  it('is as without the house, with its marks, when no solid touches an edge', () => {
    const porch = porchOf(BESIDE)
    const far = contextWith(block([9000, 9500, -700, -500]))

    expect(startingFlightPlace(porch, far)).toEqual(startingFlightPlace(porch))
    expect(startingFlightPoint(porch, far)).toEqual(startingFlightPoint(porch))
    expect(freeOpenEdgeSegments(porch, far)).toEqual(freeOpenEdgeSegments(porch))
  })
})

describe('when the house takes the last room for a new flight', () => {
  const IN_FRONT_OF_EVERY_OPEN_EDGE = contextWith(
    block([0, 2000, -3000, -2100], { kind: 'chimney', id: 'front' }),
    block([2100, 3000, -2075, -75], { kind: 'chimney', id: 'east' }),
    block([-1000, -100, -2075, -75], { kind: 'chimney', id: 'west' }),
  )

  it.each<{ label: string; porch: Porch; context: PorchContext; kind: HouseSolidKind }>([
    { label: 'a bay', porch: EAST_ONLY, context: DEEP_BAY, kind: 'bay' },
    {
      label: 'a chimney',
      porch: EAST_ONLY,
      context: contextOf({ ...house(), chimneys: [EAST_STACK] }),
      kind: 'chimney',
    },
    {
      label: 'a wall',
      porch: attachedAlong(porchOf([0, 3000, -2075, -75]), 'south', 'west'),
      context: contextOf(houseWithWing()),
      kind: 'wall',
    },
    {
      label: 'something in front of each open edge',
      porch: porchOf(BESIDE),
      context: IN_FRONT_OF_EVERY_OPEN_EDGE,
      kind: 'chimney',
    },
  ])('offers no edge and no start, and names $label', ({ porch, context, kind }) => {
    expect(freeOpenEdgeSegments(porch, context)).toEqual([])
    expect(startingFlightPlace(porch, context)).toBeUndefined()
    expect(startingFlightPoint(porch, context)).toBeUndefined()
    expect(solidInTheWayOfNewSteps(porch, context)?.kind).toBe(kind)
  })

  it('names only the solid that takes the free gap, not one beside a flight', () => {
    const steps = [flight('east', 350, { width: 700 })]
    const porch = attachedAlong(porchOf(BESIDE, steps), 'south', 'west')
    const context = contextWith(
      block([2100, 3000, -2075, -2000], { id: 'beside-the-flight' }),
      block([2100, 3000, -500, -75], { kind: 'chimney', id: 'in-the-gap' }),
    )

    expect(solidInTheWayOfNewSteps(porch, context)?.id).toBe('in-the-gap')
  })

  it('names a bay before a chimney listed first', () => {
    const porch = attachedAlong(porchOf(BESIDE), 'south', 'west')
    const context = contextWith(
      block([2100, 3000, -2075, -1100], { kind: 'chimney', id: 'first' }),
      block([2100, 3000, -1100, -75], { id: 'second' }),
    )

    expect(solidInTheWayOfNewSteps(porch, context)?.kind).toBe('bay')
  })

  it.each([
    { label: 'has room', edgeId: 'south' },
    { label: 'flights fill', edgeId: 'west' },
  ])('names nothing for an edge that $label while the house fills another', ({ edgeId }) => {
    const porch = porchOf(BESIDE, [flight('west', 1000, { width: 2000 })])
    const context = contextWith(block([2100, 3000, -2075, -75]))

    expect(solidInTheWayOnEdge(porch, 'east', context)?.id).toBe('block')
    expect(solidInTheWayOnEdge(porch, edgeId, context)).toBeUndefined()
  })

  it('names nothing while another edge has room', () => {
    const porch = attachedAlong(porchOf(SHALLOW), 'south')

    expect(startingFlightPlace(porch, DEEP_BAY)).toEqual({ edgeId: 'west', position: 750 })
    expect(solidInTheWayOfNewSteps(porch, DEEP_BAY)).toBeUndefined()
  })

  it.each<{ label: string; porch: Porch; context: PorchContext }>([
    {
      label: 'beside the house',
      porch: { ...EAST_ONLY, steps: [flight('east', 750)] },
      context: DEEP_BAY,
    },
    {
      label: 'with nothing near',
      porch: porchWithNoRoomForAFlight(),
      context: { ...SAMPLE_PORCH_CONTEXT, solids: [] },
    },
  ])('names nothing when flights fill the porch $label', ({ porch, context }) => {
    expect(solidInTheWayOfNewSteps(porch, context)).toBeUndefined()
  })
})
