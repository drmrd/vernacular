import type { Porch } from '../model/porch'
import type { Roof, RoofEdgeKind } from '../model/roof'
import type { Point, Project } from '../model/types'
import { createPorch, type NewPorchEdge } from '../porch/create-porch'
import { roofOfCorners } from '../roof/joined-roof-samples-test-support'
import type { Bounds } from '../roof/porch-run-on-test-support'
import { mirroredAcrossX } from './mirrored-porch-roof-test-support'
import { projectOf } from './porch-reuse-test-support'

const PORCH_OVERHANG_MM = 300
const HOUSE_OVERHANG_MM = 400
const HOUSE_RAKE_OVERHANG_MM = 300
const PORCH_PITCH = 0.25
const DECK_DROP_MM = 450
const STEM_LENGTH_MM = 4000
const ATTACHED_EDGES = ['stem-west', 'back-west']
const TEE_EDGE_IDS = [
  'front',
  'east-end',
  'gable-back',
  'stem-east',
  'stem-end',
  'stem-west',
  'back-west',
  'west-end',
]

/** What a case draws: the project and the rectangles that its roofs must cover, overhangs included. */
export interface Arrangement {
  project: Project
  outlines: Bounds[]
}

function teePorch(corners: readonly Point[]): Porch {
  const porch = createPorch({
    id: 'porch-tee',
    edges: corners.map(
      (start, index): NewPorchEdge => ({
        id: TEE_EDGE_IDS[index]!,
        start,
        kind: ATTACHED_EDGES.includes(TEE_EDGE_IDS[index]!) ? 'attached' : 'open',
      }),
    ),
    deckDrop: DECK_DROP_MM,
    roof: { pitch: PORCH_PITCH, overhang: PORCH_OVERHANG_MM },
  })
  return {
    ...porch,
    outline: porch.outline.map((edge) =>
      edge.id === 'gable-back' ? { ...edge, roofEdge: 'gable' as const } : edge,
    ),
  }
}

interface TeeShape {
  length: number
  depth: number
  stemWest: number
  stemWidth: number
}

/**
 * A porch of `depth` along the house wall on y = 0, from x = 0 to `length`, with a stem 4000 long
 * into the house from `stemWest` for `stemWidth`. The wall side of the arm and the west side of the
 * stem are attached, with no overhang. The edge of the arm east of the stem is a gable. Every
 * overhang is 300, so the roofs cover three rectangles: the arm, from 300 west of x = 0 to 300 east
 * of `length` and from 300 in front of the porch to the wall; the strip east of the stem from the
 * wall to 300 beyond it, under the gable; and the stem from the wall to 300 past its end, and from
 * `stemWest` to 300 east of the stem.
 */
function teeOf({ length, depth, stemWest, stemWidth }: TeeShape): Arrangement {
  const stemEast = stemWest + stemWidth
  const porch = teePorch([
    { x: 0, y: -depth },
    { x: length, y: -depth },
    { x: length, y: 0 },
    { x: stemEast, y: 0 },
    { x: stemEast, y: STEM_LENGTH_MM },
    { x: stemWest, y: STEM_LENGTH_MM },
    { x: stemWest, y: 0 },
    { x: 0, y: 0 },
  ])
  const outlines = [
    {
      west: -PORCH_OVERHANG_MM,
      south: -depth - PORCH_OVERHANG_MM,
      east: length + PORCH_OVERHANG_MM,
      north: 0,
    },
    { west: stemEast, south: 0, east: length + PORCH_OVERHANG_MM, north: PORCH_OVERHANG_MM },
    {
      west: stemWest,
      south: 0,
      east: stemEast + PORCH_OVERHANG_MM,
      north: STEM_LENGTH_MM + PORCH_OVERHANG_MM,
    },
  ]
  return { project: projectOf([], [porch]), outlines }
}

/** The T of 14000 by 1500 whose stem is 2000 wide, as drawn in plan. */
export function firstTee(): Arrangement {
  return teeOf({ length: 14000, depth: 1500, stemWest: 10000, stemWidth: 2000 })
}

/** The T of 15000 by 2000 whose stem is 3000 wide, as drawn in plan. */
export function secondTee(): Arrangement {
  return teeOf({ length: 15000, depth: 2000, stemWest: 10000, stemWidth: 3000 })
}

/** The first T read as its own mirror image across x = 0, winding kept. */
export function mirroredFirstTee(): Arrangement {
  const { project, outlines } = firstTee()
  const [floor] = project.floors
  const porch = mirroredAcrossX(floor!.porches![0]!)
  return {
    project: projectOf([], [porch]),
    outlines: outlines.map(({ west, east, ...sides }) => ({ ...sides, west: -east, east: -west })),
  }
}

type Side = 'south' | 'east' | 'north' | 'west'

interface HouseRoofShape {
  id: string
  from: Point
  to: Point
  gables: readonly Side[]
  overhang: number
}

function houseRoof({ id, from, to, gables, overhang }: HouseRoofShape): Roof {
  const kind = (side: Side): RoofEdgeKind => (gables.includes(side) ? 'gable' : 'eave')
  return roofOfCorners(
    id,
    [
      { point: from, kind: kind('south') },
      { point: { x: to.x, y: from.y }, kind: kind('east') },
      { point: to, kind: kind('north') },
      { point: { x: from.x, y: to.y }, kind: kind('west') },
    ],
    overhang,
  )
}

/** The walls moved out by the eave overhang, and on a gable side by the rake overhang. */
function houseOutline({ from, to, gables, overhang }: HouseRoofShape): Bounds {
  const rake = overhang === 0 ? 0 : HOUSE_RAKE_OVERHANG_MM
  const reach = (side: Side) => (gables.includes(side) ? rake : overhang)
  return {
    west: from.x - reach('west'),
    south: from.y - reach('south'),
    east: to.x + reach('east'),
    north: to.y + reach('north'),
  }
}

function houseArrangement(shapes: readonly HouseRoofShape[]): Arrangement {
  return { project: projectOf(shapes.map(houseRoof), []), outlines: shapes.map(houseOutline) }
}

/**
 * Three roofs from the corner (0, 0): 4000 by 8000 with an east gable, 8000 by 5000 with a south
 * and a north gable, and 6000 by 5000 with an east gable and no overhang at all.
 */
export function threeRoofsFromOneCorner(): Arrangement {
  const origin = { x: 0, y: 0 }
  return houseArrangement([
    {
      id: 'roof-a',
      from: origin,
      to: { x: 4000, y: 8000 },
      gables: ['east'],
      overhang: HOUSE_OVERHANG_MM,
    },
    {
      id: 'roof-b',
      from: origin,
      to: { x: 8000, y: 5000 },
      gables: ['south', 'north'],
      overhang: HOUSE_OVERHANG_MM,
    },
    { id: 'roof-c', from: origin, to: { x: 6000, y: 5000 }, gables: ['east'], overhang: 0 },
  ])
}

/** Three roofs that overlap one another, all with gables on the south and the north. */
export function threeRoofsWithSouthAndNorthGables(): Arrangement {
  const gables = ['south', 'north'] as const
  const overhang = HOUSE_OVERHANG_MM
  return houseArrangement([
    { id: 'roof-a', from: { x: 2000, y: 0 }, to: { x: 10000, y: 3000 }, gables, overhang },
    { id: 'roof-b', from: { x: 2000, y: 2000 }, to: { x: 10000, y: 10000 }, gables, overhang },
    { id: 'roof-c', from: { x: 2000, y: 0 }, to: { x: 6000, y: 8000 }, gables, overhang },
  ])
}
