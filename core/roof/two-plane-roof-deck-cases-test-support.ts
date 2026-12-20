import { checkedRoof } from '../index'
import type { Roof, RoofEdgeKind } from '../model/roof'
import type { Point } from '../model/types'
import { createRoof } from './create-roof'
import { LOWER_CORNERS, type Corner } from './two-plane-roof-corners-test-support'
import {
  gambrelDeckRoof,
  MANSARD_BREAK_HEIGHT_MM,
  mansardDeckRoof,
  SIDES,
} from './two-plane-roof-samples-test-support'

/** A roof with a deck and the faces it has: the lower faces, and the one deck face. */
export interface DeckCase {
  name: string
  roof: Roof
  lower: Corner[][]
  deck: Corner[]
}

/** The unit vector along the long side of the turned sample, (4, 3) over 5. */
const ALONG = 0.8
const ACROSS = 0.6
const PLATE_HEIGHT_MM = 3000
const DECK_HEIGHT_MM = 5000
const LOWER_PITCH = 2
const WIDTH_MM = 10000
const DEPTH_MM = 8000

/** The lower faces of the 10 m by 8 m sample, in outline order. */
const SAMPLE_LOWER: Corner[][] = SIDES.map((side) => LOWER_CORNERS[side] ?? [])

/**
 * The sample rectangle turned so that its long side runs along (4, 3): the corner (x, y) of the
 * sample is x * (0.8, 0.6) + y * (-0.6, 0.8), so (10000, 0) is (8000, 6000), (10000, 8000) is
 * (3200, 12400), and (0, 8000) is (-4800, 6400). Heights do not change.
 */
const TURNED_CORNERS: Point[] = [
  { x: 0, y: 0 },
  { x: 8000, y: 6000 },
  { x: 3200, y: 12400 },
  { x: -4800, y: 6400 },
]

function turned({ x, y, height }: Corner): Corner {
  return { x: ALONG * x - ACROSS * y, y: ACROSS * x + ALONG * y, height }
}

/**
 * The deck corners of the turned sample: (1000, 1000) is (800 - 600, 600 + 800) = (200, 1400),
 * (9000, 1000) is (7200 - 600, 5400 + 800) = (6600, 6200), (9000, 7000) is (7200 - 4200, 5400 +
 * 5600) = (3000, 11000), and (1000, 7000) is (800 - 4200, 600 + 5600) = (-3400, 6200).
 */
const TURNED_DECK: Corner[] = [
  { x: 200, y: 1400, height: DECK_HEIGHT_MM },
  { x: 6600, y: 6200, height: DECK_HEIGHT_MM },
  { x: 3000, y: 11000, height: DECK_HEIGHT_MM },
  { x: -3400, y: 6200, height: DECK_HEIGHT_MM },
]

/** The sample rectangle walked clockwise; the model keeps outlines counterclockwise. */
const CLOCKWISE_CORNERS: Point[] = [
  { x: 0, y: 0 },
  { x: 0, y: DEPTH_MM },
  { x: WIDTH_MM, y: DEPTH_MM },
  { x: WIDTH_MM, y: 0 },
]

function deckRoofOn(id: string, corners: Point[], kinds: RoofEdgeKind[] = []): Roof {
  return createRoof({
    id,
    edges: corners.map((start, index) => ({
      id: SIDES[index] ?? `side-${index}`,
      start,
      kind: kinds[index] ?? 'eave',
    })),
    pitch: LOWER_PITCH,
    overhang: 0,
    rakeOverhang: 0,
    plateHeight: PLATE_HEIGHT_MM,
    profile: { breaks: [{ height: MANSARD_BREAK_HEIGHT_MM, pitchAbove: 0 }] },
  })
}

const RECTANGLE_CORNERS = [
  { x: 0, y: 0 },
  { x: WIDTH_MM, y: 0 },
  { x: WIDTH_MM, y: DEPTH_MM },
  { x: 0, y: DEPTH_MM },
]

/*
 * With the break 2000 above the plate and a lower pitch of 2, the lower slope runs 1000 in from
 * its plate line to reach the deck at 3000 + 2000 = 5000. The deck is the part of the footprint
 * at least 1000 in from every eave. A gable or an abutting side has no lower plane, so the deck
 * runs out to that side.
 */
const GABLE_EAST_LOWER: Corner[][] = [
  [
    { x: 0, y: 0, height: 3000 },
    { x: 10000, y: 0, height: 3000 },
    { x: 10000, y: 1000, height: 5000 },
    { x: 1000, y: 1000, height: 5000 },
  ],
  [
    { x: 10000, y: 8000, height: 3000 },
    { x: 0, y: 8000, height: 3000 },
    { x: 1000, y: 7000, height: 5000 },
    { x: 10000, y: 7000, height: 5000 },
  ],
  [
    { x: 0, y: 8000, height: 3000 },
    { x: 0, y: 0, height: 3000 },
    { x: 1000, y: 1000, height: 5000 },
    { x: 1000, y: 7000, height: 5000 },
  ],
]
const ABUTTING_SOUTH_LOWER: Corner[][] = [
  [
    { x: 10000, y: 0, height: 3000 },
    { x: 10000, y: 8000, height: 3000 },
    { x: 9000, y: 7000, height: 5000 },
    { x: 9000, y: 0, height: 5000 },
  ],
  [
    { x: 10000, y: 8000, height: 3000 },
    { x: 0, y: 8000, height: 3000 },
    { x: 1000, y: 7000, height: 5000 },
    { x: 9000, y: 7000, height: 5000 },
  ],
  [
    { x: 0, y: 8000, height: 3000 },
    { x: 0, y: 0, height: 3000 },
    { x: 1000, y: 0, height: 5000 },
    { x: 1000, y: 7000, height: 5000 },
  ],
]

/** The gambrel: its two long slopes end in a deck strip from y = 1000 to y = 7000. */
const GAMBREL_LOWER: Corner[][] = [
  [
    { x: 0, y: 0, height: 3000 },
    { x: 10000, y: 0, height: 3000 },
    { x: 10000, y: 1000, height: 5000 },
    { x: 0, y: 1000, height: 5000 },
  ],
  [
    { x: 10000, y: 8000, height: 3000 },
    { x: 0, y: 8000, height: 3000 },
    { x: 0, y: 7000, height: 5000 },
    { x: 10000, y: 7000, height: 5000 },
  ],
]

export const DECK_CASES: DeckCase[] = [
  {
    name: 'the sample mansard',
    roof: mansardDeckRoof(),
    lower: SAMPLE_LOWER,
    deck: [
      { x: 1000, y: 1000, height: 5000 },
      { x: 9000, y: 1000, height: 5000 },
      { x: 9000, y: 7000, height: 5000 },
      { x: 1000, y: 7000, height: 5000 },
    ],
  },
  {
    name: 'a mansard turned to run along (4, 3)',
    roof: deckRoofOn('mansard-turned', TURNED_CORNERS),
    lower: SAMPLE_LOWER.map((face) => face.map(turned)),
    deck: TURNED_DECK,
  },
  {
    name: 'a mansard stored clockwise, wound by the roof rules',
    roof: checkedRoof(deckRoofOn('mansard-clockwise', CLOCKWISE_CORNERS)),
    lower: SAMPLE_LOWER,
    deck: [
      { x: 1000, y: 1000, height: 5000 },
      { x: 9000, y: 1000, height: 5000 },
      { x: 9000, y: 7000, height: 5000 },
      { x: 1000, y: 7000, height: 5000 },
    ],
  },
  {
    name: 'a mansard with a gable on its east side',
    roof: deckRoofOn('mansard-gable-east', RECTANGLE_CORNERS, ['eave', 'gable']),
    lower: GABLE_EAST_LOWER,
    deck: [
      { x: 1000, y: 1000, height: 5000 },
      { x: 10000, y: 1000, height: 5000 },
      { x: 10000, y: 7000, height: 5000 },
      { x: 1000, y: 7000, height: 5000 },
    ],
  },
  {
    name: 'a mansard with an abutting wall on its south side',
    roof: deckRoofOn('mansard-abutting-south', RECTANGLE_CORNERS, ['abutting']),
    lower: ABUTTING_SOUTH_LOWER,
    deck: [
      { x: 1000, y: 0, height: 5000 },
      { x: 9000, y: 0, height: 5000 },
      { x: 9000, y: 7000, height: 5000 },
      { x: 1000, y: 7000, height: 5000 },
    ],
  },
  {
    name: 'the gambrel',
    roof: gambrelDeckRoof(),
    lower: GAMBREL_LOWER,
    deck: [
      { x: 0, y: 1000, height: 5000 },
      { x: 10000, y: 1000, height: 5000 },
      { x: 10000, y: 7000, height: 5000 },
      { x: 0, y: 7000, height: 5000 },
    ],
  },
]
