import { describe, expect, it } from 'vitest'
import { createElementKindRegistry } from '../elements/element-kind'
import { createEmptyProject, createFloor } from '../model/factories'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import {
  joinedSamplePorch,
  oneStory,
  roofOfCorners,
} from '../roof/joined-roof-samples-test-support'
import { unwalled, walled } from '../porch/porch-cheek-walls-test-support'
import { turnedAboutOrigin } from '../porch/porch-inside-corner-samples-test-support'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../porch/porch-samples-test-support'
import { nodesOf } from './nodes-of'
import { PORCH_HIT_PRIORITY, porchHit } from './porch-hit'
import { porchKind } from './porch-kind'
import { porchSceneNode, type PorchNodeContext } from './porch-scene-node'
import { roofKind } from './roof-kind'
import { createSceneGraphDeriver } from './scene-graph-deriver'
import { around } from './scene-node-test-support'

const TOLERANCE = 50
const TURN_DEGREES = 10
/** The corner (2400, -840) of the sample flight, turned by 10 degrees about the origin. */
const TURNED_WALL_CORNER_Y = -410.48

const context: PorchNodeContext = {
  floor: createFloor('Ground', {
    id: 'floor-1',
    elevation: SAMPLE_PORCH_CONTEXT.floor.elevation,
    defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
  }),
  gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation,
}

/**
 * The sample porch: a deck from (0, 0) to (6000, 2400) with the house to the north, one flight of
 * three treads from y = 0 down to y = -840 between x = 2400 and x = 3600, and a roof whose lines
 * run from -300 to 6300 across and from -300 to 2400 up.
 */
const porch = porchSceneNode(samplePorch(), context)

/** A porch the porch rules reject, so its node has no deck and no flight. */
const emptyPorch = porchSceneNode(samplePorch({ railing: { height: 0 } }), context)

const DECK_MIDDLE: Point = { x: 3000, y: 1200 }
const TREAD_MIDDLE: Point = { x: 3000, y: -420 }
const UNDER_THE_EAVE: Point = { x: 500, y: -150 }

describe('porchHit', () => {
  it('bounds the porch with the box around the deck, the treads, and the roof lines', () => {
    expect(porchHit.bounds(porch)).toEqual({
      min: { x: -300, y: -840 },
      max: { x: 6300, y: 2400 },
    })
  })

  it('hits at distance 0 inside the deck', () => {
    expect(porchHit.hitTest(porch, DECK_MIDDLE, TOLERANCE)).toBe(0)
  })

  it('hits at distance 0 on a tread', () => {
    expect(porchHit.hitTest(porch, TREAD_MIDDLE, TOLERANCE)).toBe(0)
  })

  it('hits at the distance outside the deck edge, within the tolerance', () => {
    const outsideSouthEdge = { x: 500, y: -30 }

    expect(porchHit.hitTest(porch, outsideSouthEdge, TOLERANCE)).toBeCloseTo(30, 6)
  })

  it('takes the nearer of the deck and a tread', () => {
    const besideTheFirstTread = { x: 2380, y: -10 }

    expect(porchHit.hitTest(porch, besideTheFirstTread, TOLERANCE)).toBeCloseTo(10, 6)
  })

  it('misses under the roof beyond the tolerance of the deck and the treads', () => {
    expect(porchHit.hitTest(porch, UNDER_THE_EAVE, TOLERANCE)).toBeNull()
  })

  it('misses inside the house', () => {
    const insideHouse = { x: 3000, y: 2900 }

    expect(porchHit.hitTest(porch, insideHouse, TOLERANCE)).toBeNull()
  })

  it('is never hit when the porch has no deck and no flight', () => {
    expect(porchHit.hitTest(emptyPorch, DECK_MIDDLE, TOLERANCE)).toBeNull()
    expect(porchHit.crossesRect(emptyPorch, around(DECK_MIDDLE, 5000))).toBe(false)
  })

  it('crosses a rectangle that the deck crosses', () => {
    expect(porchHit.crossesRect(porch, around(DECK_MIDDLE, 100))).toBe(true)
  })

  it('crosses a rectangle that a tread crosses', () => {
    expect(porchHit.crossesRect(porch, around({ x: 3000, y: -700 }, 50))).toBe(true)
  })

  it('does not cross a rectangle under the eave only', () => {
    expect(porchHit.crossesRect(porch, around(UNDER_THE_EAVE, 50))).toBe(false)
  })

  it('has the porch hit priority', () => {
    expect(porchHit.hitPriority).toBe(PORCH_HIT_PRIORITY)
  })
})

describe('porchHit on the cheek walls of a flight of porch steps', () => {
  const stone = walled()
  const withWalls = porchSceneNode(stone, context)
  // The walls of the sample flight are 200 thick, so these are more than the tolerance from a tread.
  const inAWall: [string, Point][] = [
    ['start', { x: 2500, y: -420 }],
    ['end', { x: 3500, y: -420 }],
  ]

  it.each(inAWall)('hits at distance 0 inside the %s wall', (_, point) => {
    expect(porchHit.hitTest(withWalls, point, TOLERANCE)).toBe(0)
  })

  it.each(inAWall)('crosses a rectangle inside the %s wall alone', (_, point) => {
    expect(porchHit.crossesRect(withWalls, around(point, 50))).toBe(true)
  })

  it('bounds a turned porch down to the outer foot corner of a wall, as without walls', () => {
    const turned = turnedAboutOrigin(stone, TURN_DEGREES)
    const boundsOf = (porchAsStored: Porch) =>
      porchHit.bounds(porchSceneNode(porchAsStored, context))
    const bounds = boundsOf(turned)

    // The treads between the walls stop about 35 mm short of this.
    expect(bounds?.min.y).toBeCloseTo(TURNED_WALL_CORNER_Y, 0)
    expect(bounds).toEqual(boundsOf(unwalled(turned)))
  })
})

describe('porchHit bounds of a porch whose roof another roof covers', () => {
  /**
   * A wide roof, higher than the porch roof everywhere,
   * over the porch from (2000, -2000) to (8000, 0).
   */
  const coveringRoof = roofOfCorners('roof-covering', [
    { point: { x: -1000, y: -3500 }, kind: 'eave' },
    { point: { x: 11000, y: -3500 }, kind: 'eave' },
    { point: { x: 11000, y: 6000 }, kind: 'eave' },
    { point: { x: -1000, y: 6000 }, kind: 'eave' },
  ])

  it('includes the footprint of the porch roof, which has no lines left', () => {
    const project = {
      ...createEmptyProject({
        name: 'House',
        units: 'metric',
        period: 'victorian',
        appVersion: '0.1.0',
      }),
      ...oneStory([coveringRoof], [joinedSamplePorch()]),
    }
    const graph = createSceneGraphDeriver(createElementKindRegistry([roofKind, porchKind]))(project)
    const [covered] = nodesOf(graph, porchKind)
    if (covered === undefined) {
      throw new Error('no porch node')
    }

    expect(covered.roof?.lines).toEqual([])
    // The 300 mm overhang passes the deck (2000..8000, -2000..0) on the three free sides;
    // the attached north side stays at 0.
    expect(porchHit.bounds(covered)).toEqual({
      min: { x: 1700, y: -2300 },
      max: { x: 8300, y: 0 },
    })
  })
})
