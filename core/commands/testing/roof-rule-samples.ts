// The commands that break each roof rule on the schema fixture. The main roof of the fixture is
// a box with the edges roof-main-south, roof-main-east, roof-main-north, and roof-main-west.

import type { Roof, RoofEdgeKind, RoofGutter } from '../../model/roof'
import { createRoof } from '../../roof/create-roof'
import {
  addRoofs,
  setRoofEdgeGutters,
  setRoofEdgeKinds,
  setRoofForm,
  setRoofParameters,
  type RoofParameters,
} from '../handlers/roof-commands'
import { boxRoof } from './box-roof'
import { FIXTURE_IDS } from './extensions-fixture'
import { entry } from './rule-breaking-entry'

const ids = FIXTURE_IDS
const FLOOR = ids.groundFloor
const ROOF = ids.mainRoof
const VALID: RoofParameters = { pitch: 0.5, overhang: 400, rakeOverhang: 400 }
const BREAK_HEIGHT_MM = 1000
const ONE_BREAK = { height: BREAK_HEIGHT_MM, pitchAbove: 0.1 }
const OFFSET_MM = 20_000
const BEYOND_THE_SUPPORTED_EXTENT_MM = 5_000_000
const NO_SUCH_EDGE = 'edge-nobody'
const SLIVER_LENGTH_MM = 1000
const SLIVER_HEIGHT_MM = 0.1
const GUTTER: RoofGutter = { kind: 'box', width: 200, depth: 125, liner: 'terne' }
const TOO_WIDE_GUTTER_MM = 601
const AS_DEEP_AS_THE_EAVE_MM = 200

function parameters(overrides: Partial<RoofParameters>) {
  return setRoofParameters(FLOOR, ROOF, { ...VALID, ...overrides })
}

/** A triangle too thin to give a roof face. */
function sliverRoof(): Roof {
  const edges = [
    { id: 'a', start: { x: 0, y: 0 }, kind: 'gable' as const },
    { id: 'b', start: { x: SLIVER_LENGTH_MM, y: 0 } },
    { id: 'c', start: { x: SLIVER_LENGTH_MM / 2, y: SLIVER_HEIGHT_MM } },
  ]
  return createRoof({ id: 'roof-sliver', edges, pitch: VALID.pitch, overhang: 0 })
}

/** A box roof whose south edge, of the given kind, holds the gutter. */
function addGuttered(gutter: RoofGutter, kind: RoofEdgeKind = 'eave') {
  const roof = boxRoof('roof-gutter', { southMm: OFFSET_MM })
  const outline = roof.outline.map((edge, index) =>
    index === 0 ? { ...edge, kind, gutter } : edge,
  )
  return addRoofs(FLOOR, [{ ...roof, outline }])
}

function allGables(): Record<string, 'gable'> {
  const sides = ['south', 'east', 'north', 'west']
  return Object.fromEntries(sides.map((side) => [`${ROOF}-${side}`, 'gable' as const]))
}

export const ROOF_RULE_SAMPLES = [
  entry('roof/id-separator', () => addRoofs(FLOOR, [boxRoof('roof:colon')])),
  entry('roof/none-given', () => addRoofs(FLOOR, [])),
  entry('roof/id-taken', () =>
    addRoofs(FLOOR, [boxRoof('roof-twice'), boxRoof('roof-twice', { southMm: OFFSET_MM })]),
  ),
  entry('roof/id-taken', () => addRoofs(FLOOR, [boxRoof(ROOF, { southMm: OFFSET_MM })])),
  entry('roof/id-taken', () => addRoofs(FLOOR, [boxRoof(ids.mainPorch, { southMm: OFFSET_MM })])),
  entry('roof/not-on-floor', () => setRoofParameters(FLOOR, 'roof-nobody', VALID)),
  entry('roof/needs-eave', () => setRoofEdgeKinds(FLOOR, ROOF, allGables())),
  entry('roof/no-such-edge', () => setRoofEdgeKinds(FLOOR, ROOF, { [NO_SUCH_EDGE]: 'gable' })),
  entry('roof/edge-kinds-empty', () => setRoofEdgeKinds(FLOOR, ROOF, {})),
  entry('roof/edge-kinds-empty', () => setRoofForm(FLOOR, ROOF, { kinds: {}, parameters: VALID })),
  entry('roof/pitch-range', () => parameters({ pitch: 0 })),
  entry('roof/overhang-range', () => parameters({ overhang: -1 })),
  entry('roof/overhang-range', () => parameters({ rakeOverhang: -1 })),
  entry('roof/plate-height', () => parameters({ plateHeight: 0 })),
  entry('roof/profile-break-count', () => parameters({ profile: { breaks: [] } })),
  entry('roof/profile-break-count', () =>
    parameters({ profile: { breaks: [ONE_BREAK, { ...ONE_BREAK, height: 2 * BREAK_HEIGHT_MM }] } }),
  ),
  entry('roof/break-height', () =>
    parameters({ profile: { breaks: [{ ...ONE_BREAK, height: 0 }] } }),
  ),
  entry('roof/upper-pitch', () =>
    parameters({ profile: { breaks: [{ ...ONE_BREAK, pitchAbove: VALID.pitch }] } }),
  ),
  entry('roof/supported-extent', () =>
    addRoofs(FLOOR, [boxRoof('roof-far', { westMm: BEYOND_THE_SUPPORTED_EXTENT_MM })]),
  ),
  entry('roof/has-face', () => addRoofs(FLOOR, [sliverRoof()])),
  entry('roof/edge-gutters-empty', () => setRoofEdgeGutters(FLOOR, ROOF, {})),
  entry('roof/gutter-width', () => addGuttered({ ...GUTTER, width: TOO_WIDE_GUTTER_MM })),
  entry('roof/gutter-depth', () => addGuttered({ ...GUTTER, depth: AS_DEEP_AS_THE_EAVE_MM })),
  entry('roof/gutter-on-eave', () => addGuttered(GUTTER, 'gable')),
]
