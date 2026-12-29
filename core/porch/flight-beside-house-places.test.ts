import { describe, expect, it } from 'vitest'
import { southBay } from '../bay/bay-house-test-support'
import { sampleBay, sampleBowBay, sampleBoxBay } from '../bay/bay-test-support'
import type { Bay } from '../model/bay'
import type { Porch, PorchSteps } from '../model/porch'
import type { Point } from '../model/types'
import { settledFlight, solidMetByFlight } from './flight-beside-house'
import {
  BESIDE,
  block,
  boxBay,
  cheekWalls,
  contextOf,
  contextWith,
  flight,
  house,
  IN_FRONT,
  porchOf,
  SIDE_STEPS,
  type PorchSides,
} from './flight-beside-house-test-support'
import { flightLiesWithin, flightsOverlap } from './porch-flight-span'
import type { PorchContext } from './porch-levels'
import { clockwiseForm } from './porch-samples-test-support'

/** The bay blocks the places 1425 to 4575 of the front edge, which is 6000 long. */
const FRONT_BAY = house([boxBay({ position: 4000, depth: 1500 })])
const NEAR = flight('south', 1800, { id: 'near', width: 300 })
const FAR = flight('south', 4200, { id: 'far', width: 300 })

describe('a flight that moves along an edge with other flights', () => {
  it.each([
    { label: 'on the near side', others: [NEAR, FAR], asked: 2500, place: 1050 },
    { label: 'on the far side', others: [NEAR, FAR], asked: 3500, place: 4950 },
    { label: 'on the side of the edge start, on a tie', others: [], asked: 3000, place: 1425 },
    { label: 'there too between two flights', others: [NEAR, FAR], asked: 3000, place: 1050 },
  ])('takes the nearest free place $label', ({ others, asked, place }) => {
    const steps = flight('south', asked)
    const porch = porchOf(IN_FRONT, [...others, steps])

    const settled = settledFlight(porch, steps, contextOf(FRONT_BAY))

    expect(settled.flight).toEqual({ ...steps, position: expect.closeTo(place, 2) as number })
  })

  it('finds the same place on a porch stored clockwise', () => {
    // Stored clockwise, the front edge runs from the east, so 4200 is 1800 from its west end.
    const stored = clockwiseForm(porchOf(IN_FRONT, [{ ...NEAR, position: 4200 }]))
    const steps = flight('south', 2500)

    const settled = settledFlight(stored, steps, contextOf(FRONT_BAY))

    expect(settled.flight?.position).toBeCloseTo(1050, 2)
  })

  it('finds the same bay and place on a porch stored clockwise', () => {
    const stored = clockwiseForm(porchOf(BESIDE))
    const context = contextOf(house([southBay()]))

    const settled = settledFlight(stored, SIDE_STEPS, context)

    expect(solidMetByFlight(stored, SIDE_STEPS, context)?.id).toBe('bay-1')
    expect(settled.flight?.position).toBeCloseTo(1049.93, 2)
    expect(solidMetByFlight(stored, settled.flight as PorchSteps, context)).toBeUndefined()
  })

  it('is not held back by a flight on another edge', () => {
    const other = flight('south', 1400, { id: 'other' })
    const porch = porchOf(BESIDE, [other, SIDE_STEPS])

    const settled = settledFlight(porch, SIDE_STEPS, contextWith())

    expect(settled.flight).toBe(SIDE_STEPS)
  })
})

describe('the places beside which a flight settles', () => {
  it.each([
    { end: 'start', asked: 100, place: 600 },
    { end: 'far end', asked: 1900, place: 1400 },
  ])('include the $end of the edge', ({ asked, place }) => {
    const steps = flight('east', asked)

    const settled = settledFlight(porchOf(BESIDE), steps, contextWith())

    expect(settled).toStrictEqual({ flight: { ...steps, position: place } })
  })

  // Each solid ends 0.5 mm past the flight that is flush with that end of the edge.
  it.each<{ end: string; sides: PorchSides; asked: number; place: number }>([
    { end: 'start', sides: [2100, 3000, -875.5, -75], asked: 1400, place: 600 },
    { end: 'far end', sides: [2100, 3000, -2075, -1274.5], asked: 700, place: 1400 },
  ])('include the $end of the edge beside a solid', ({ sides, asked, place }) => {
    const settled = settledFlight(porchOf(BESIDE), flight('east', asked), contextWith(block(sides)))

    expect(settled.flight?.position).toBe(place)
  })

  it('go to the edge start on a tie, in whatever order the solids are listed', () => {
    const steps = flight('east', 1000, { width: 400 })
    // Alone, the first blocks 800 to 1300 and the second 700 to 1200.
    const farther = block([2100, 2300, -1075, -975], { id: 'farther' })
    const nearer = block([2100, 2300, -1175, -1075], { id: 'nearer' })

    const settled = settledFlight(porchOf(BESIDE), steps, contextWith(farther, nearer))

    expect(settled.flight?.position).toBeCloseTo(700, 2)
  })

  it.each([
    { label: 'square to the axes', turn: 0, shift: { x: 0, y: 0 } },
    { label: 'turned and shifted', turn: 0.5, shift: { x: 4300, y: -2100 } },
  ])('are the same on a porch and a solid $label', ({ turn, shift }) => {
    const moved = ({ x, y }: Point): Point => ({
      x: x * Math.cos(turn) - y * Math.sin(turn) + shift.x,
      y: x * Math.sin(turn) + y * Math.cos(turn) + shift.y,
    })
    const square = porchOf(BESIDE)
    const porch = {
      ...square,
      outline: square.outline.map((edge) => ({ ...edge, start: moved(edge.start) })),
    }
    const solid = block([2500, 3000, -700, -75])
    const context = contextWith({ ...solid, footprint: solid.footprint.map(moved) })

    const settled = settledFlight(porch, SIDE_STEPS, context)

    expect(settled.flight?.position).toBeCloseTo(775, 2)
  })
})

/** Numbers from 0 to 1 that are the same on each run for one seed (mulberry32). */
function seededNumbers(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), state | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

interface Scene {
  porch: Porch
  asked: PorchSteps
  context: PorchContext
  length: number
}

function randomScene(seed: number): Scene {
  const next = seededNumbers(seed)
  const between = (low: number, high: number) => Math.round(low + next() * (high - low))
  const shape = [sampleBay, sampleBoxBay, sampleBowBay][between(0, 2)] as (
    changes: Partial<Bay>,
  ) => Bay
  const bay = shape({
    side: 'negative',
    position: between(2800, 5200),
    width: between(1500, 3200),
    depth: between(300, 1200),
    ...(next() < 0.25 ? { support: 'bracket' as const } : {}),
  })
  const length = between(1500, 4000)
  const width = between(500, 1200)
  const walled =
    next() < 0.5 ? { material: 'stone', cheekWalls: cheekWalls('level', between(100, 400)) } : {}
  const place = () => between(width / 2, length - width / 2)
  const asked = flight('east', place(), { width, ...walled })
  const other = flight('east', between(150, length - 150), { id: 'other', width: 300 })
  return {
    porch: porchOf([0, 2000, -75 - length, -75], next() < 0.5 ? [other, asked] : [asked]),
    asked,
    context: contextOf(house([bay], -between(300, 1500))),
    length,
  }
}

function isFree({ porch, context }: Scene, steps: PorchSteps): boolean {
  const others = porch.steps.filter(({ id }) => id !== steps.id)
  return (
    solidMetByFlight(porch, steps, context) === undefined &&
    !others.some((other) => flightsOverlap(other, steps))
  )
}

/** The free places of a 5 mm grid along the edge that are nearer to the asked one than `reach`. */
function freePlacesNearerThan(scene: Scene, reach: number): number[] {
  const { asked, length } = scene
  const first = asked.width / 2
  const count = Math.floor((length - asked.width) / 5) + 1
  return Array.from({ length: count }, (_, step) => first + step * 5).filter(
    (position) =>
      Math.abs(position - asked.position) < reach && isFree(scene, { ...asked, position }),
  )
}

const SEEDS = Array.from({ length: 80 }, (_, index) => index + 1)

describe('the place of a flight beside bays of many shapes', () => {
  it('is free, on its edge, and the nearest, or there is no free place', () => {
    const outcomes = { stayed: 0, moved: 0, refused: 0 }
    for (const seed of SEEDS) {
      const scene = randomScene(seed)
      const settled = settledFlight(scene.porch, scene.asked, scene.context).flight
      if (settled === undefined) {
        outcomes.refused += 1
        expect(freePlacesNearerThan(scene, Infinity), `seed ${seed}`).toEqual([])
        continue
      }
      outcomes[settled === scene.asked ? 'stayed' : 'moved'] += 1
      expect(isFree(scene, settled), `seed ${seed}`).toBe(true)
      expect(flightLiesWithin(settled, scene.length), `seed ${seed}`).toBe(true)
      const moved = Math.abs(settled.position - scene.asked.position)
      expect(freePlacesNearerThan(scene, moved - 1), `seed ${seed}`).toEqual([])
    }

    for (const count of Object.values(outcomes)) expect(count).toBeGreaterThan(4)
  })
})
