import { describe, expect, it } from 'vitest'
import { createFloor } from '../model/factories'
import { surfaceKey } from '../model/paint'
import type { Roof } from '../model/roof'
import { oneStory, placedOf } from '../roof/joined-roof-samples-test-support'
import { placedRoofBodies } from '../roof/placed-roof-bodies'
import { deriveRoofGeometry } from '../roof/roof-geometry'
import { HIP_KINDS, planArea, sampleRoof } from '../roof/roof-samples-test-support'
import {
  crossWingRoof,
  gambrelDeckRoof,
  gambrelRoof,
  mansardDeckRoof,
  mansardRoof,
  SIDES,
} from '../roof/two-plane-roof-samples-test-support'
import { othersOf } from '../roof/visible-roof-faces-test-support'
import { roofPlanesOf } from './roof-planes'
import { roofSceneNode, type RoofPlaneNode } from './roof-scene-node'

const AREA_TOLERANCE_DIGITS = 0
const DECK_HEIGHT_MM = 5000
const OUTLINE_MM2 = 80_000_000
const MANSARD_DECK_MM2 = 48_000_000
const GAMBREL_DECK_MM2 = 60_000_000
const LOWER_MM2: Record<string, number> = {
  south: 9_000_000,
  north: 9_000_000,
  east: 7_000_000,
  west: 7_000_000,
}
const GAMBREL_LOWER_MM2 = 10_000_000
const DECK_UNDER_THE_SHORT_WING_MM2 = 2000 * 2500
const DECK_UNDER_THE_LONG_WING_MM2 = 2000 * 6000
const WING_ENDING_ON_THE_DECK_MM = 3500
const WING_THROUGH_THE_DECK_MM = 9000

const floor = createFloor('Ground', { id: 'f1', elevation: 0, defaultCeilingHeight: 2438 })

function isDeck(plane: RoofPlaneNode): boolean {
  return 'deck' in plane && plane.deck === true
}

function deckOf(planes: readonly RoofPlaneNode[]): RoofPlaneNode {
  const decks = planes.filter(isDeck)
  if (decks.length !== 1) throw new Error(`expected one deck plane, found ${decks.length}`)
  return decks[0] as RoofPlaneNode
}

function lowerOf(planes: readonly RoofPlaneNode[]): RoofPlaneNode[] {
  return planes.filter((plane) => !isDeck(plane))
}

function areaOf(plane: RoofPlaneNode): number {
  return plane.pieces.reduce((sum, piece) => sum + planArea(piece), 0)
}

function planesOfRoof(roof: Roof): RoofPlaneNode[] {
  return roofPlanesOf(roof, deriveRoofGeometry(roof, floor))
}

describe('the planes of a decked mansard', () => {
  const roof = mansardDeckRoof()
  const planes = planesOfRoof(roof)

  it('are the four lower planes of the sides in outline order, then one deck plane', () => {
    expect(planes).toHaveLength(SIDES.length + 1)
    expect(lowerOf(planes).map(({ edgeId }) => edgeId)).toStrictEqual(SIDES)
    expect(isDeck(planes.at(-1) as RoofPlaneNode)).toBe(true)
    expect(planes.filter(isDeck)).toHaveLength(1)
  })

  it('give each lower plane the surface of its edge, with no tier and the whole roof as fallback', () => {
    for (const plane of lowerOf(planes)) {
      expect('tier' in plane).toBe(false)
      expect(plane.surface).toStrictEqual({
        kind: 'roof-plane',
        roofId: roof.id,
        edgeId: plane.edgeId,
      })
      expect(plane.fallbackSurface).toStrictEqual({ kind: 'roof-plane', roofId: roof.id })
    }
  })

  it('give the deck its own surface, the whole roof as fallback, and no edge', () => {
    const deck = deckOf(planes)

    expect(deck.edgeId).toBeUndefined()
    expect(deck.surface).toStrictEqual({ kind: 'roof-deck', roofId: roof.id })
    expect(deck.fallbackSurface).toStrictEqual({ kind: 'roof-plane', roofId: roof.id })
    expect(surfaceKey(deck.surface)).toBe('roof-deck:mansard-deck')
  })

  it('give every plane its own paint key', () => {
    const keys = planes.map((plane) => surfaceKey(plane.surface))

    expect(new Set(keys).size).toBe(planes.length)
  })

  it('cover the deck with pieces that lie level at the deck height', () => {
    const deck = deckOf(planes)

    expect(areaOf(deck)).toBeCloseTo(MANSARD_DECK_MM2, AREA_TOLERANCE_DIGITS)
    for (const corner of deck.pieces.flat()) expect(corner.height).toBeCloseTo(DECK_HEIGHT_MM)
  })

  it('cover the area inside the outline once, lower planes and deck, with no gap and no overlap', () => {
    for (const plane of lowerOf(planes)) {
      expect(areaOf(plane)).toBeCloseTo(
        LOWER_MM2[plane.edgeId ?? 'no edge'] ?? Number.NaN,
        AREA_TOLERANCE_DIGITS,
      )
    }
    expect(planes.reduce((sum, plane) => sum + areaOf(plane), 0)).toBeCloseTo(
      OUTLINE_MM2,
      AREA_TOLERANCE_DIGITS,
    )
  })

  it('reach the scene node of the roof as they are', () => {
    const nodePlanes = roofSceneNode(roof, floor).planes

    expect(nodePlanes.map((plane) => surfaceKey(plane.surface))).toStrictEqual(
      planes.map((plane) => surfaceKey(plane.surface)),
    )
    expect(areaOf(deckOf(nodePlanes))).toBeCloseTo(MANSARD_DECK_MM2, AREA_TOLERANCE_DIGITS)
  })
})

describe('the planes of a decked gambrel', () => {
  const roof = gambrelDeckRoof()
  const planes = planesOfRoof(roof)

  it('are a lower plane on each long side and one deck plane for the strip between them', () => {
    expect(lowerOf(planes).map(({ edgeId }) => edgeId)).toStrictEqual(['south', 'north'])
    expect(planes).toHaveLength(3)
    for (const plane of lowerOf(planes)) {
      expect(areaOf(plane)).toBeCloseTo(GAMBREL_LOWER_MM2, AREA_TOLERANCE_DIGITS)
    }
    expect(areaOf(deckOf(planes))).toBeCloseTo(GAMBREL_DECK_MM2, AREA_TOLERANCE_DIGITS)
    expect(surfaceKey(deckOf(planes).surface)).toBe('roof-deck:gambrel-deck')
  })
})

describe('the planes of a roof with no deck', () => {
  it.each([
    ['a plain hip', sampleRoof(HIP_KINDS)],
    ['a mansard', mansardRoof()],
    ['a gambrel', gambrelRoof()],
  ])('have no deck plane for %s', (_name, roof: Roof) => {
    expect(planesOfRoof(roof).filter(isDeck)).toStrictEqual([])
    expect(roofSceneNode(roof, floor).planes.filter(isDeck)).toStrictEqual([])
  })
})

describe('the planes of a decked mansard that a gable wing cuts the deck of into pieces', () => {
  function planesAmong(northY: number): RoofPlaneNode[] {
    const roofs = [mansardDeckRoof(), crossWingRoof({ northY })]
    const project = oneStory(roofs)
    const placed = placedOf(project, 'mansard-deck')
    const joined = { placed, others: othersOf(placedRoofBodies(project), placed) }
    return roofSceneNode(roofs[0] as Roof, floor, joined).planes as RoofPlaneNode[]
  }

  it.each([
    [
      'ends on the deck',
      {
        northY: WING_ENDING_ON_THE_DECK_MM,
        hiddenMm2: DECK_UNDER_THE_SHORT_WING_MM2,
        pieceCount: 3,
      },
    ],
    [
      'runs through the deck',
      { northY: WING_THROUGH_THE_DECK_MM, hiddenMm2: DECK_UNDER_THE_LONG_WING_MM2, pieceCount: 2 },
    ],
  ])(
    'are still one deck plane with the pieces left of the deck when the wing %s',
    (_name, { northY, hiddenMm2, pieceCount }) => {
      const planes = planesAmong(northY)
      const deck = deckOf(planes)

      expect(planes).toHaveLength(SIDES.length + 1)
      expect(deck.pieces).toHaveLength(pieceCount)
      expect(areaOf(deck)).toBeCloseTo(MANSARD_DECK_MM2 - hiddenMm2, AREA_TOLERANCE_DIGITS)
      expect(deck.surface).toStrictEqual({ kind: 'roof-deck', roofId: 'mansard-deck' })
    },
  )
})
