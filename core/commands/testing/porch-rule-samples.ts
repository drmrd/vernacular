// The commands that break each porch rule on the schema fixture. The fixture's main porch has the
// edges porch-edge-south, porch-edge-east, porch-edge-north (attached), and porch-edge-west, and
// one flight of steps on the west edge. Most commands add the sample porch of the porch tests with
// one field gone wrong, because adding a porch runs every rule on the whole porch.

import type { Porch, PorchSteps, PorchSupports } from '../../model/porch'
import type { Point } from '../../model/types'
import {
  SAMPLE_SUPPORTS,
  entryBayPorch,
  wrapAroundPorch,
} from '../../porch/porch-inside-corner-samples-test-support'
import { samplePorch } from '../../porch/porch-samples-test-support'
import {
  addPorch,
  addPorchSteps,
  removePorch,
  removePorchSteps,
  setPorchParameters,
  setPorchRoofGutters,
} from '../handlers/porch-commands'
import { FIXTURE_IDS } from './extensions-fixture'
import { entry } from './rule-breaking-entry'

const ids = FIXTURE_IDS
const FLOOR = ids.groundFloor
const PORCH = ids.mainPorch
const NEW_PORCH_ID = 'porch-added'
const ATTACHED_EDGE = 'porch-edge-north'
const FAR_MM = 5_000_000
const PIER_BEYOND_THE_BEAM_MM = 5000
const PIER_WIDER_THAN_THE_PORCH_MM = 1300
const FLIGHT_BEYOND_THE_EDGE_MM = 100_000
const NO_SUCH_STEPS = 'steps-nobody'

function added(overrides: Partial<Porch>) {
  return addPorch(FLOOR, samplePorch({ id: NEW_PORCH_ID, ...overrides }))
}

function supportsWith(overrides: Partial<PorchSupports>): PorchSupports {
  const { supports } = samplePorch()
  if (supports === undefined) throw new Error('the sample porch has supports')
  return { ...supports, ...overrides }
}

function flightWith(overrides: Partial<PorchSteps>): PorchSteps[] {
  const [flight] = samplePorch().steps
  if (flight === undefined) throw new Error('the sample porch has a flight of steps')
  return [{ ...flight, ...overrides }]
}

function withSupports(overrides: Partial<PorchSupports>) {
  return added({ supports: supportsWith(overrides) })
}

function onFlight(overrides: Partial<PorchSteps>) {
  return added({ steps: flightWith(overrides) })
}

function shiftedFar(): Porch['outline'] {
  return samplePorch().outline.map((edge) => ({
    ...edge,
    start: { ...edge.start, x: edge.start.x + FAR_MM },
  }))
}

function allAttached(): Porch['outline'] {
  return samplePorch().outline.map((edge) => ({ ...edge, kind: 'attached' as const }))
}

function flightOnMainPorch(): PorchSteps {
  return {
    id: 'steps-added',
    edgeId: 'porch-edge-south',
    position: 750,
    width: 1000,
    treadDepth: 280,
  }
}

const MAIN_FLIGHT = ids.mainPorchSteps

/** Two blocks that touch at one corner, so the outline crosses itself there. */
const FIGURE_OF_EIGHT: Point[] = [
  { x: 0, y: 0 },
  { x: 4000, y: 0 },
  { x: 4000, y: 3000 },
  { x: 2000, y: 3000 },
  { x: 2000, y: -2000 },
  { x: 0, y: -2000 },
]

/** An L whose west edge runs at a slant, so its inside corner sits beside a corner that is not square. */
const OBLIQUE_WEST_EDGE: Point[] = [
  { x: -2000, y: -2000 },
  { x: 10000, y: -2000 },
  { x: 10000, y: 0 },
  { x: 0, y: 0 },
  { x: 0, y: 6000 },
  { x: -1500, y: 6000 },
]

/** Two blocks joined by a neck 100 mm wide, narrower than the 300 mm piers, so the column line crosses. */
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

/** An L whose two arms are 1 mm wide, too thin to hold a roof body. */
const THIN_ARMS: Point[] = [
  { x: 0, y: 0 },
  { x: 5000, y: 0 },
  { x: 5000, y: 1 },
  { x: 1, y: 1 },
  { x: 1, y: 5000 },
  { x: 0, y: 5000 },
]

/** The roofed wrap-around sample porch with its outline replaced by open edges through `corners`. */
function addedThrough(corners: readonly Point[], overrides: Partial<Porch> = {}) {
  const outline = corners.map((start, index) => ({
    id: `edge-${index}`,
    start,
    kind: 'open' as const,
  }))
  return addPorch(FLOOR, wrapAroundPorch({ id: NEW_PORCH_ID, outline, ...overrides }))
}

/** The entry bay sample porch with a gable on one of the two front edges under one slope. */
function addedWithMixedFrontKinds() {
  const porch = entryBayPorch({ id: NEW_PORCH_ID })
  const outline = porch.outline.map((edge) =>
    edge.id === 'front-east' ? { ...edge, roofEdge: 'gable' as const } : edge,
  )
  return addPorch(FLOOR, { ...porch, outline })
}

export const PORCH_RULE_SAMPLES = [
  entry('porch/id-separator', () => added({ id: 'porch:colon' })),
  entry('porch/id-taken', () => added({ id: PORCH })),
  entry('porch/id-taken', () => added({ id: ids.mainRoof })),
  entry('porch/needs-open-edge', () => added({ outline: allAttached() })),
  entry('porch/deck-drop', () => added({ deckDrop: -1 })),
  entry('porch/plate-height', () => added({ plateHeight: 0 })),
  entry('porch/column-width', () => withSupports({ columnWidth: 0 })),
  entry('porch/maximum-spacing', () => withSupports({ maximumSpacing: 0 })),
  entry('porch/pier-height', () => withSupports({ pierHeight: -1 })),
  entry('porch/pier-width', () => withSupports({ pierWidth: 0 })),
  entry('porch/railing-height', () => added({ railing: { height: 0 } })),
  entry('porch/steps-width', () => onFlight({ width: 0 })),
  entry('porch/steps-tread-depth', () => onFlight({ treadDepth: 0 })),
  entry('porch/cheek-wall-height', () =>
    onFlight({ cheekWalls: { top: 'sloped', height: -1, thickness: 200 } }),
  ),
  entry('porch/cheek-wall-thickness', () =>
    onFlight({ cheekWalls: { top: 'sloped', height: 200, thickness: 0 } }),
  ),
  entry('porch/steps-position', () => onFlight({ position: Number.NaN })),
  entry('porch/steps-open-edge', () => onFlight({ edgeId: 'north' })),
  entry('porch/steps-within-edge', () => onFlight({ position: FLIGHT_BEYOND_THE_EDGE_MM })),
  entry('porch/steps-unique-ids', () =>
    added({ steps: [...flightWith({}), ...flightWith({ edgeId: 'east' })] }),
  ),
  entry('porch/steps-overlap', () =>
    added({ steps: [...flightWith({}), ...flightWith({ id: 'steps-on-top' })] }),
  ),
  entry('porch/column-line', () => withSupports({ pierWidth: PIER_WIDER_THAN_THE_PORCH_MM })),
  entry('porch/pier-below-beam', () => withSupports({ pierHeight: PIER_BEYOND_THE_BEAM_MM })),
  entry('porch/supported-extent', () => added({ outline: shiftedFar() })),
  entry('porch/outline-crossing', () => addedThrough(FIGURE_OF_EIGHT)),
  entry('porch/outline-square-corners', () => addedThrough(OBLIQUE_WEST_EDGE)),
  entry('porch/column-line-crossing', () =>
    addedThrough(NARROW_NECK, { supports: SAMPLE_SUPPORTS }),
  ),
  entry('porch/roof-side-kind', addedWithMixedFrontKinds),
  entry('porch/roof-cover', () => addedThrough(THIN_ARMS)),
  entry('porch/not-on-floor', () => removePorch(FLOOR, 'porch-nobody')),
  entry('porch/not-on-floor', () => setPorchParameters(FLOOR, 'porch-nobody', { deckDrop: 0 })),
  entry('porch/steps-id-taken', () =>
    addPorchSteps(FLOOR, PORCH, { ...flightOnMainPorch(), id: MAIN_FLIGHT }),
  ),
  entry('porch/steps-in-the-way', () => addPorchSteps(FLOOR, PORCH, flightOnMainPorch())),
  entry('porch/no-such-steps', () => removePorchSteps(FLOOR, PORCH, NO_SUCH_STEPS)),
  entry('porch/roof-gutters-empty', () => setPorchRoofGutters(FLOOR, PORCH, {})),
  entry('porch/no-such-roof-side', () =>
    setPorchRoofGutters(FLOOR, PORCH, { [ATTACHED_EDGE]: null }),
  ),
  entry('roof/pitch-range', () => added({ roof: { pitch: 0, overhang: 0 } })),
]
