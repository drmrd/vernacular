import { describe, expect, it } from 'vitest'
import type { PlanPrimitive } from '../elements/plan-primitive'
import {
  extent,
  onRaisedPiers,
  SLOPED,
  unwalled,
  walled,
} from '../porch/porch-cheek-walls-test-support'
import { about, flightOf } from '../porch/porch-flight-test-support'
import type { PorchFlight } from '../porch/porch-steps'
import { porchFlightPrimitives } from './porch-plan-lines'

const ONE_RISER_GRADE_MM = -640
const HIDDEN = { stroke: 'hiddenLine', dash: 'hidden' }
const OUTLINE = { stroke: 'outline' }
const TREADS = ['polygon', 'polygon', 'polygon']
const WALLS = ['polygon', 'polygon']
const RISER_LINES = ['polyline', 'polyline', 'polyline']
const ARROW = ['polyline', 'polyline']

const stone = () => flightOf(unwalled(walled()))
const walledStone = () => flightOf(walled())

const shapesOf = (flight: PorchFlight) => porchFlightPrimitives(flight).map(({ shape }) => shape)

const hiddenOf = (primitives: PlanPrimitive[]) =>
  primitives.filter(({ style }) => style.dash === 'hidden')

/** The primitives between the treads and riser lines before them and the arrow after them. */
const wallsOf = (flight: PorchFlight) =>
  porchFlightPrimitives(flight)
    .slice(0, -ARROW.length)
    .slice(TREADS.length + RISER_LINES.length)

/** How far apart the two barbs of the arrowhead stand across a flight on the south edge. */
function barbSpread(flight: PorchFlight): number {
  const head = porchFlightPrimitives(flight).at(-1)
  const [from = 0, to = 0] = extent((head?.points ?? []).map(({ x }) => x))
  return to - from
}

describe('the plan shapes of a stone flight of porch steps', () => {
  it('are the treads, then a line for each riser face, then the arrow', () => {
    const flight = stone()

    const primitives = porchFlightPrimitives(flight)

    expect(shapesOf(flight)).toEqual([...TREADS, ...RISER_LINES, ...ARROW])
    expect(primitives.slice(0, TREADS.length).map(({ points }) => points)).toEqual(
      flight.treads.map(({ corners }) => corners),
    )
  })

  it('draw each riser face dashed below the walls, one nosing behind the front of its tread', () => {
    const riserLine = (y: number) => ({
      shape: 'polyline',
      points: [
        { x: about(2400), y: about(y) },
        { x: about(3600), y: about(y) },
      ],
      layer: 'belowWalls',
      style: HIDDEN,
    })

    expect(hiddenOf(porchFlightPrimitives(stone()))).toStrictEqual([
      riserLine(-250),
      riserLine(-530),
      riserLine(-810),
    ])
  })

  it('outline each cheek wall below the walls, after the riser lines and before the arrow', () => {
    const flight = walledStone()

    expect(shapesOf(flight)).toEqual([...TREADS, ...RISER_LINES, ...WALLS, ...ARROW])
    expect(wallsOf(flight)).toStrictEqual(
      flight.cheekWalls.map(({ footprint }) => ({
        shape: 'polygon',
        points: footprint,
        layer: 'belowWalls',
        style: OUTLINE,
      })),
    )
  })

  it('keep the barbs of the arrow to the width between the cheek walls', () => {
    const clearShare = (1200 - 2 * SLOPED.thickness) / 1200

    expect(barbSpread(walledStone())).toBeCloseTo(barbSpread(stone()) * clearShare, 6)
  })

  it('start the cheek walls at the outline of the porch also when it stands on raised piers', () => {
    const raised = flightOf(onRaisedPiers())

    const outlines = wallsOf(raised).map(({ points }) => [
      extent(points.map(({ x }) => x)),
      extent(points.map(({ y }) => y)),
    ])

    expect(outlines).toEqual([
      [
        [about(2400), about(2600)],
        [about(-840), about(0)],
      ],
      [
        [about(3400), about(3600)],
        [about(-840), about(0)],
      ],
    ])
    expect(porchFlightPrimitives(raised)).toEqual(porchFlightPrimitives(walledStone()))
  })

  it('are nothing for a flight with no tread', () => {
    expect(porchFlightPrimitives(flightOf(walled(), ONE_RISER_GRADE_MM))).toEqual([])
  })
})

describe('the plan shapes of a flight of porch steps in another material', () => {
  it.each([
    ['wood', walled({ material: 'wood' })],
    ['plain masonry', unwalled(walled({ material: 'masonry' }))],
  ])('are the treads and the arrow for a %s flight', (_, porch) => {
    const flight = flightOf(porch)

    const primitives = porchFlightPrimitives(flight)

    expect(shapesOf(flight)).toEqual([...TREADS, ...ARROW])
    expect(primitives.map(({ style }) => style)).toStrictEqual(primitives.map(() => OUTLINE))
  })

  it('outline the cheek walls of a masonry flight between its treads and its arrow', () => {
    const flight = flightOf(walled({ material: 'masonry' }))

    const primitives = porchFlightPrimitives(flight)

    expect(shapesOf(flight)).toEqual([...TREADS, ...WALLS, ...ARROW])
    expect(primitives.slice(TREADS.length, -ARROW.length).map(({ points }) => points)).toEqual(
      flight.cheekWalls.map(({ footprint }) => footprint),
    )
  })
})
