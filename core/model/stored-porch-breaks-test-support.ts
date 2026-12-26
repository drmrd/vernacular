// The porches that a stored project can hold although a porch rule refuses them. Each takes the
// place of the fixture's porches and is a sample porch with one value gone wrong.

import { FIXTURE_IDS } from '../commands/testing/extensions-fixture'
import {
  SAMPLE_SUPPORTS,
  entryBayPorch,
  wrapAroundPorch,
} from '../porch/porch-inside-corner-samples-test-support'
import { samplePorch } from '../porch/porch-samples-test-support'
import type { Porch, PorchEdge, PorchSteps, PorchSupports } from './porch'
import { groundFloorOf, itemOf, storedBreak, type StoredBreak } from './stored-break-test-support'
import type { Point } from './types'

const FAR_MM = 5_000_000
const PIER_BEYOND_THE_BEAM_MM = 5000
const PIER_WIDER_THAN_THE_PORCH_MM = 1300
const FLIGHT_BEYOND_THE_EDGE_MM = 100_000

/** Two blocks that touch at one corner, so the outline crosses itself there. */
const FIGURE_OF_EIGHT: Point[] = [
  { x: 0, y: 0 },
  { x: 4000, y: 0 },
  { x: 4000, y: 3000 },
  { x: 2000, y: 3000 },
  { x: 2000, y: -2000 },
  { x: 0, y: -2000 },
]

/** An L whose west edge runs at a slant. */
const OBLIQUE_WEST_EDGE: Point[] = [
  { x: -2000, y: -2000 },
  { x: 10000, y: -2000 },
  { x: 10000, y: 0 },
  { x: 0, y: 0 },
  { x: 0, y: 6000 },
  { x: -1500, y: 6000 },
]

/** Two blocks joined by a neck narrower than the piers. */
const NARROW_NECK: Point[] = [
  { x: 0, y: 0 },
  { x: 5000, y: 0 },
  { x: 5000, y: 2000 },
  { x: 10000, y: 2000 },
  { x: 10000, y: 4000 },
  { x: 4900, y: 4000 },
  { x: 4900, y: 2000 },
  { x: 0, y: 2000 },
]

/** An L whose two arms are too thin to hold a roof body. */
const THIN_ARMS: Point[] = [
  { x: 0, y: 0 },
  { x: 5000, y: 0 },
  { x: 5000, y: 1 },
  { x: 1, y: 1 },
  { x: 1, y: 5000 },
  { x: 0, y: 5000 },
]

/** A corner on the line of its two neighbors. */
const STRAIGHT_CORNER: Point[] = [
  { x: 0, y: 0 },
  { x: 2000, y: 0 },
  { x: 4000, y: 0 },
  { x: 4000, y: 4000 },
  { x: 0, y: 4000 },
]

function openOutline(corners: readonly Point[]): PorchEdge[] {
  return corners.map((start, index) => ({ id: `edge-${index}`, start, kind: 'open' }))
}

function supportsWith(overrides: Partial<PorchSupports>): Porch {
  const { supports } = samplePorch()
  if (supports === undefined) throw new Error('the sample porch has supports')
  return samplePorch({ supports: { ...supports, ...overrides } })
}

function flights(...overrides: Partial<PorchSteps>[]): Porch {
  const [flight] = samplePorch().steps
  if (flight === undefined) throw new Error('the sample porch has a flight of steps')
  return samplePorch({ steps: overrides.map((changes) => ({ ...flight, ...changes })) })
}

function everySideAttached(): Porch {
  const porch = samplePorch()
  return { ...porch, outline: porch.outline.map((edge) => ({ ...edge, kind: 'attached' })) }
}

function shiftedFar(): Porch {
  const porch = samplePorch()
  const outline = porch.outline.map((edge) => ({
    ...edge,
    start: { ...edge.start, x: edge.start.x + FAR_MM },
  }))
  return { ...porch, outline }
}

/** The entry bay porch with a gable on one of the two front edges under one slope. */
function mixedFrontKinds(): Porch {
  const porch = entryBayPorch()
  const outline = porch.outline.map((edge) =>
    edge.id === 'front-east' ? { ...edge, roofEdge: 'gable' as const } : edge,
  )
  return { ...porch, outline }
}

const BESIDE = 'porch-beside'

/** A porch whose id something else in the building already has. */
function porchIdTaken(what: string, id: string, change: StoredBreak['change']) {
  return storedBreak('porch/id-taken', what, { change, elements: [{ kind: 'porch', id }] })
}

/** The ids that a porch shares with something other than a porch of its own floor. */
const PORCH_ID_TAKEN_ELSEWHERE = [
  porchIdTaken('a porch with the id of one on the floor below', BESIDE, (project) => {
    groundFloorOf(project).porches = [samplePorch({ id: BESIDE })]
    itemOf(project.floors, FIXTURE_IDS.upperFloor).porches = [samplePorch({ id: BESIDE })]
  }),
  porchIdTaken('a porch with the id of a roof', FIXTURE_IDS.mainRoof, (project) => {
    groundFloorOf(project).porches = [samplePorch({ id: FIXTURE_IDS.mainRoof })]
  }),
]

/** One break on the ground floor, whose only porches are the ones given. */
function porchBreak<Name extends StoredBreak['rule']>(
  rule: Name,
  what: string,
  ...porches: Porch[]
): StoredBreak<Name> {
  return storedBreak(rule, what, {
    change: (project) => {
      groundFloorOf(project).porches = porches
    },
    elements: [{ kind: 'porch', id: porches[0]?.id ?? '' }],
  })
}

const PORCH_VALUE_BREAKS = [
  porchBreak('porch/id-separator', 'a porch id with a colon', samplePorch({ id: 'porch:colon' })),
  porchBreak(
    'porch/id-taken',
    'two porches with one id',
    samplePorch(),
    samplePorch({ outline: shiftedSouth() }),
  ),
  porchBreak('porch/needs-open-edge', 'a porch with every side attached', everySideAttached()),
  porchBreak('porch/deck-drop', 'a negative deck drop', samplePorch({ deckDrop: -1 })),
  porchBreak('porch/plate-height', 'a porch plate at the deck', samplePorch({ plateHeight: 0 })),
  porchBreak('porch/column-width', 'columns of no width', supportsWith({ columnWidth: 0 })),
  porchBreak('porch/maximum-spacing', 'no column spacing', supportsWith({ maximumSpacing: 0 })),
  porchBreak('porch/pier-height', 'a negative pier height', supportsWith({ pierHeight: -1 })),
  porchBreak('porch/pier-width', 'piers of no width', supportsWith({ pierWidth: 0 })),
  porchBreak(
    'porch/railing-height',
    'a railing of no height',
    samplePorch({ railing: { height: 0 } }),
  ),
  porchBreak(
    'porch/column-line',
    'piers wider than the porch has room for',
    supportsWith({ pierWidth: PIER_WIDER_THAN_THE_PORCH_MM }),
  ),
  porchBreak(
    'porch/pier-below-beam',
    'piers taller than the beam',
    supportsWith({ pierHeight: PIER_BEYOND_THE_BEAM_MM }),
  ),
  porchBreak('porch/supported-extent', 'a porch far outside the supported square', shiftedFar()),
  porchBreak(
    'roof/pitch-range',
    'a flat porch roof pitch',
    samplePorch({ roof: { pitch: 0, overhang: 0 } }),
  ),
]

const PORCH_STEPS_BREAKS = [
  porchBreak('porch/steps-width', 'steps of no width', flights({ width: 0 })),
  porchBreak('porch/steps-tread-depth', 'treads of no depth', flights({ treadDepth: 0 })),
  porchBreak(
    'porch/cheek-wall-height',
    'cheek walls of a negative height',
    flights({ cheekWalls: { top: 'sloped', height: -1, thickness: 200 } }),
  ),
  porchBreak(
    'porch/cheek-wall-thickness',
    'cheek walls of no thickness',
    flights({ cheekWalls: { top: 'sloped', height: 200, thickness: 0 } }),
  ),
  porchBreak('porch/steps-open-edge', 'steps on an attached side', flights({ edgeId: 'north' })),
  porchBreak(
    'porch/steps-within-edge',
    'steps past the end of their side',
    flights({ position: FLIGHT_BEYOND_THE_EDGE_MM }),
  ),
  porchBreak('porch/steps-unique-ids', 'two flights with one id', flights({}, { edgeId: 'east' })),
  porchBreak('porch/steps-overlap', 'two flights in one place', flights({}, { id: 'on-top' })),
]

const PORCH_OUTLINE_BREAKS = [
  porchBreak(
    'porch/outline-crossing',
    'a porch outline that crosses itself',
    wrapAroundPorch({ outline: openOutline(FIGURE_OF_EIGHT) }),
  ),
  porchBreak(
    'porch/outline-square-corners',
    'a dented porch outline with a slanted side',
    wrapAroundPorch({ outline: openOutline(OBLIQUE_WEST_EDGE) }),
  ),
  porchBreak(
    'porch/column-line-crossing',
    'a porch with a neck narrower than its piers',
    wrapAroundPorch({ outline: openOutline(NARROW_NECK), supports: SAMPLE_SUPPORTS }),
  ),
  porchBreak('porch/roof-side-kind', 'a gable on part of one porch slope', mixedFrontKinds()),
  porchBreak(
    'porch/roof-cover',
    'porch arms too thin to roof',
    wrapAroundPorch({ outline: openOutline(THIN_ARMS) }),
  ),
  porchBreak(
    'loop/convex',
    'a porch outline with a straight corner',
    samplePorch({ outline: openOutline(STRAIGHT_CORNER), steps: [] }),
  ),
]

/** The sample porch's outline moved clear of its first place. */
function shiftedSouth(): Porch['outline'] {
  return samplePorch().outline.map((edge) => ({
    ...edge,
    start: { ...edge.start, y: edge.start.y - PIER_BEYOND_THE_BEAM_MM },
  }))
}

export const STORED_PORCH_BREAKS = [
  ...PORCH_VALUE_BREAKS,
  ...PORCH_ID_TAKEN_ELSEWHERE,
  ...PORCH_STEPS_BREAKS,
  ...PORCH_OUTLINE_BREAKS,
]
