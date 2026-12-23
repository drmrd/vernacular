// The roofs that a stored project can hold although a roof rule refuses them. Each is a box added
// clear of the fixture's two roofs, with one value gone wrong.

import { boxRoof, type BoxRoofOptions } from '../commands/testing/box-roof'
import { FIXTURE_IDS } from '../commands/testing/extensions-fixture'
import { createRoof } from '../roof/create-roof'
import type { Roof, RoofEdge, RoofGutter } from './roof'
import { groundFloorOf, storedBreak, type StoredBreak } from './stored-break-test-support'

const ADDED = 'roof-added'
const CLEAR_SOUTH_MM = 20_000
const BEYOND_THE_SUPPORTED_EXTENT_MM = 5_000_000
const BREAK_HEIGHT_MM = 1000
const UPPER_PITCH = 0.1
const PITCH_AS_STEEP_AS_BELOW = 0.5
const SLIVER_LENGTH_MM = 1000
const SLIVER_HEIGHT_MM = 0.1
const SIDE_MM = 4000
const HALF_A_MILLIMETER = 0.5
const GUTTER: RoofGutter = { kind: 'box', width: 200, depth: 125, liner: 'terne' }
const TOO_WIDE_GUTTER_MM = 601
const AS_DEEP_AS_THE_EAVE_MM = 200

type Corner = readonly [number, number]

const SQUARE: readonly Corner[] = [
  [0, 0],
  [SIDE_MM, 0],
  [SIDE_MM, SIDE_MM],
  [0, SIDE_MM],
]

function added(overrides: Partial<Roof> = {}, options: BoxRoofOptions = {}): Roof {
  return { ...boxRoof(ADDED, { southMm: CLEAR_SOUTH_MM, ...options }), ...overrides }
}

/** An added roof whose outline runs through the corners, clear of the fixture's roofs. */
function throughCorners(corners: readonly Corner[], idOf = (index: number) => `edge-${index}`) {
  const outline: RoofEdge[] = corners.map(([x, y], index) => ({
    id: idOf(index),
    start: { x, y: y + CLEAR_SOUTH_MM },
    kind: 'eave',
  }))
  return added({ outline })
}

/** An added roof with the edge changes on its south edge. */
function withSouthEdge(changes: Partial<RoofEdge>): Roof {
  const roof = added()
  const outline = roof.outline.map((edge, index) => (index === 0 ? { ...edge, ...changes } : edge))
  return { ...roof, outline }
}

function sliver(): Roof {
  const edges = [
    { id: 'a', start: { x: 0, y: CLEAR_SOUTH_MM }, kind: 'gable' as const },
    { id: 'b', start: { x: SLIVER_LENGTH_MM, y: CLEAR_SOUTH_MM } },
    { id: 'c', start: { x: SLIVER_LENGTH_MM / 2, y: CLEAR_SOUTH_MM + SLIVER_HEIGHT_MM } },
  ]
  return createRoof({ id: ADDED, edges, pitch: PITCH_AS_STEEP_AS_BELOW, overhang: 0 })
}

function everyEdgeAGable(): Roof {
  const roof = added()
  return { ...roof, outline: roof.outline.map((edge) => ({ ...edge, kind: 'gable' })) }
}

/** One break on the ground floor for the added roofs, naming the first of them. */
function roofBreak<Name extends StoredBreak['rule']>(
  rule: Name,
  what: string,
  ...roofs: Roof[]
): StoredBreak<Name> {
  return storedBreak(rule, what, {
    change: (project) => groundFloorOf(project).roofs?.push(...roofs),
    elements: [{ kind: 'roof', id: roofs[0]?.id ?? ADDED }],
  })
}

const ONE_BREAK = { height: BREAK_HEIGHT_MM, pitchAbove: UPPER_PITCH }

const ROOF_VALUE_BREAKS = [
  roofBreak('roof/id-separator', 'a roof id with a colon', boxRoof('roof:colon')),
  roofBreak('roof/needs-eave', 'a roof of gables only', everyEdgeAGable()),
  roofBreak('roof/pitch-range', 'a flat pitch', added({ pitch: 0 })),
  roofBreak('roof/overhang-range', 'a negative overhang', added({ overhang: -1 })),
  roofBreak('roof/plate-height', 'a plate at the floor', added({ plateHeight: 0 })),
  roofBreak(
    'roof/profile-break-count',
    'a profile with two breaks',
    added({ profile: { breaks: [ONE_BREAK, { ...ONE_BREAK, height: 2 * BREAK_HEIGHT_MM }] } }),
  ),
  roofBreak(
    'roof/upper-pitch',
    'an upper pitch as steep as the pitch below it',
    added({ profile: { breaks: [{ ...ONE_BREAK, pitchAbove: PITCH_AS_STEEP_AS_BELOW }] } }),
  ),
  roofBreak(
    'roof/supported-extent',
    'a roof far outside the supported square',
    added({}, { westMm: BEYOND_THE_SUPPORTED_EXTENT_MM }),
  ),
  roofBreak('roof/has-face', 'a roof too thin to have a face', sliver()),
]

const ROOF_GUTTER_BREAKS = [
  roofBreak(
    'roof/gutter-width',
    'a gutter wider than a roof may have',
    withSouthEdge({ gutter: { ...GUTTER, width: TOO_WIDE_GUTTER_MM } }),
  ),
  roofBreak(
    'roof/gutter-depth',
    'a gutter as deep as its eave',
    withSouthEdge({ gutter: { ...GUTTER, depth: AS_DEEP_AS_THE_EAVE_MM } }),
  ),
  roofBreak(
    'roof/gutter-on-eave',
    'a gutter on a gable',
    withSouthEdge({ kind: 'gable', gutter: GUTTER }),
  ),
]

/** The rules of a convex loop, broken by the outline of a roof. */
const ROOF_LOOP_BREAKS = [
  roofBreak('loop/minimum-edges', 'an outline of two edges', throughCorners(SQUARE.slice(0, 2))),
  roofBreak(
    'loop/unique-edge-ids',
    'an outline with one edge id four times',
    throughCorners(SQUARE, () => 'same-edge'),
  ),
  roofBreak(
    'loop/edge-length',
    'an outline edge of half a millimeter',
    throughCorners([
      [0, 0],
      [HALF_A_MILLIMETER, 0],
      [SIDE_MM, SIDE_MM],
    ]),
  ),
  roofBreak(
    'loop/convex',
    'a notched roof outline',
    throughCorners([
      [0, 0],
      [SIDE_MM, 0],
      [SIDE_MM / 2, SIDE_MM / 2],
      [SIDE_MM, SIDE_MM],
      [0, SIDE_MM],
    ]),
  ),
]

/** Breaks between the roof that is added and one that the floor already holds or gets twice. */
const ROOF_PAIR_BREAKS = [
  roofBreak(
    'roof/id-taken',
    'two roofs with one id',
    added(),
    added({}, { southMm: 2 * CLEAR_SOUTH_MM }),
  ),
  storedBreak('roof/distinct-footprint', 'two roofs in one place', {
    change: (project) => {
      const main = groundFloorOf(project).roofs?.[0]
      if (main === undefined) throw new Error('the fixture has a main roof')
      groundFloorOf(project).roofs?.push({ ...boxRoof(ADDED), outline: copiedOutline(main) })
    },
    elements: [
      { kind: 'roof', id: FIXTURE_IDS.mainRoof },
      { kind: 'roof', id: ADDED },
    ],
  }),
]

/** The outline of a roof again, under new edge ids. */
function copiedOutline(roof: Roof): RoofEdge[] {
  return roof.outline.map((edge) => ({
    ...edge,
    id: `${edge.id}-again`,
    start: { ...edge.start },
  }))
}

export const STORED_ROOF_BREAKS = [
  ...ROOF_VALUE_BREAKS,
  ...ROOF_GUTTER_BREAKS,
  ...ROOF_LOOP_BREAKS,
  ...ROOF_PAIR_BREAKS,
]
