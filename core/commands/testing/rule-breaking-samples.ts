// One command for each rule name that breaks that rule on the schema fixture, and one for each
// place a handler checks a length. The sweep in rule-breaking-samples.test.ts dispatches each of
// them and expects the rejection of the rule. A name that RuleName does not list does not compile.

import { setWallThickness } from '../handlers/wall-commands'
import { resizeFurniture, setFurnitureHeight } from '../handlers/furniture-commands'
import { setFurnitureElevation } from '../handlers/furniture-elevation-and-fit-commands'
import {
  resizeOpening,
  resizeOpeningEdge,
  setOpeningProjection,
  setOpeningSillOrLintel,
} from '../handlers/opening-commands'
import { setRoomCeilingHeight } from '../handlers/room-commands'
import { assignSurfaceTreatment, setSurfaceEntries } from '../handlers/paint-commands'
import { addFinishRegion } from '../handlers/finish-region-commands'
import { colorFromHex } from '../../color/color'
import { patternTreatment } from '../../model/paint'
import { runningBond } from './brick-bond-fixture'
import { FIXTURE_IDS } from './extensions-fixture'
import { wainscotParts } from './finish-region-fixture'
import { entry, type RuleBreakingSample } from './rule-breaking-entry'
import { BAY_RULE_SAMPLES } from './bay-rule-samples'
import { LOOP_RULE_SAMPLES } from './loop-rule-samples'
import { OTHER_RULE_SAMPLES } from './other-rule-samples'
import { PORCH_RULE_SAMPLES } from './porch-rule-samples'
import { ROOF_RULE_SAMPLES } from './roof-rule-samples'

const ids = FIXTURE_IDS
const FLOOR = ids.groundFloor
const VALID_WIDTH_MM = 900
const VALID_HEIGHT_MM = 2000
const NEGATIVE_MM = -1
const NO_SIZE_PLANKS = patternTreatment('plank', 0, [colorFromHex('#c8b89a')])

/** The command that breaks each rule that has a sample; a rule may have several. */
export const RULE_BREAKING_SAMPLES = [
  entry('length/positive', () => setWallThickness(FLOOR, ids.mainWall, 0)),
  entry('length/non-negative', () => setFurnitureElevation(FLOOR, ids.furniture, NEGATIVE_MM)),
  ...ROOF_RULE_SAMPLES,
  ...LOOP_RULE_SAMPLES,
  ...PORCH_RULE_SAMPLES,
  ...BAY_RULE_SAMPLES,
  ...OTHER_RULE_SAMPLES,
]

/** One place where a handler checks a length: the rule it names, the label, and the bad value. */
export interface LengthRuleSite {
  readonly site: string
  readonly rule: 'length/positive' | 'length/non-negative'
  readonly label: string
  readonly valueMm: number
  readonly command: RuleBreakingSample
}

const OPENING_SIZE = { width: VALID_WIDTH_MM, height: VALID_HEIGHT_MM, sillHeight: 0 }
const FOOTPRINT = { width: VALID_WIDTH_MM, depth: VALID_WIDTH_MM }
const NEW_AREA = {
  id: 'finish-region-added',
  parts: wainscotParts(),
  target: { kind: 'story-exterior' as const, floorId: FLOOR },
}
const ROOM = { roomId: ids.roomKey, recordId: ids.mainRoomRecord }
const STORY_CLADDING = { kind: 'story-exterior' as const, floorId: FLOOR }

interface SiteSpec {
  readonly rule: LengthRuleSite['rule']
  readonly label: string
}

const POSITIVE = (label: string): SiteSpec => ({ rule: 'length/positive', label })
const NON_NEGATIVE = (label: string): SiteSpec => ({ rule: 'length/non-negative', label })

function site(name: string, spec: SiteSpec, command: RuleBreakingSample): LengthRuleSite {
  const valueMm = spec.rule === 'length/positive' ? 0 : NEGATIVE_MM
  return { site: name, ...spec, valueMm, command }
}

/** Every handler check of a length: twenty, over wall, furniture, opening, room, and paint. */
export const LENGTH_RULE_SITES: readonly LengthRuleSite[] = [
  site('set wall thickness', POSITIVE('Thickness'), () => setWallThickness(FLOOR, ids.mainWall, 0)),
  site('resize furniture, width', POSITIVE('Width'), () =>
    resizeFurniture(FLOOR, ids.furniture, { ...FOOTPRINT, width: 0 }),
  ),
  site('resize furniture, depth', POSITIVE('Depth'), () =>
    resizeFurniture(FLOOR, ids.furniture, { ...FOOTPRINT, depth: 0 }),
  ),
  site('set furniture height', POSITIVE('Height'), () =>
    setFurnitureHeight(FLOOR, ids.furniture, 0),
  ),
  site('set furniture elevation', NON_NEGATIVE('Elevation'), () =>
    setFurnitureElevation(FLOOR, ids.furniture, NEGATIVE_MM),
  ),
  site('resize opening, width', POSITIVE('Width'), () =>
    resizeOpening(FLOOR, ids.mainOpening, { ...OPENING_SIZE, width: 0 }),
  ),
  site('resize opening, height', POSITIVE('Height'), () =>
    resizeOpening(FLOOR, ids.mainOpening, { ...OPENING_SIZE, height: 0 }),
  ),
  site('resize opening, sill height', NON_NEGATIVE('Sill height'), () =>
    resizeOpening(FLOOR, ids.mainOpening, { ...OPENING_SIZE, sillHeight: NEGATIVE_MM }),
  ),
  site('resize opening edge', POSITIVE('Width'), () =>
    resizeOpeningEdge(FLOOR, ids.mainOpening, 0, 0),
  ),
  site('set opening projection', NON_NEGATIVE('Projection'), () =>
    setOpeningProjection(FLOOR, ids.mainOpening, NEGATIVE_MM),
  ),
  site('set opening sill or lintel, height', POSITIVE('Height'), () =>
    setOpeningSillOrLintel(FLOOR, ids.mainOpening, {
      part: 'sill',
      value: { kind: 'stone', height: 0 },
    }),
  ),
  site('set opening sill or lintel, projection', POSITIVE('Projection'), () =>
    setOpeningSillOrLintel(FLOOR, ids.mainOpening, {
      part: 'lintel',
      value: { kind: 'stone', projection: 0 },
    }),
  ),
  site('set opening sill or lintel, extension', NON_NEGATIVE('Extension'), () =>
    setOpeningSillOrLintel(FLOOR, ids.mainOpening, {
      part: 'sill',
      value: { kind: 'stone', extension: NEGATIVE_MM },
    }),
  ),
  site('set room ceiling height', POSITIVE('Ceiling height'), () => setRoomCeilingHeight(ROOM, 0)),
  site('size of a pattern', POSITIVE('Size'), () =>
    assignSurfaceTreatment({ kind: 'floor', floorId: FLOOR }, NO_SIZE_PLANKS),
  ),
  site('size of a pattern among several entries', POSITIVE('Size'), () =>
    setSurfaceEntries(
      [{ surface: { kind: 'floor', floorId: FLOOR }, treatment: NO_SIZE_PLANKS }],
      'Paint surfaces',
    ),
  ),
  site('size of the pattern of a new area', POSITIVE('Size'), () =>
    addFinishRegion(NEW_AREA, NO_SIZE_PLANKS),
  ),
  site('length of a brick', POSITIVE('Brick length'), () =>
    assignSurfaceTreatment(STORY_CLADDING, runningBond({ length: 0 })),
  ),
  site('width of a brick', POSITIVE('Brick width'), () =>
    assignSurfaceTreatment(STORY_CLADDING, runningBond({ width: 0 })),
  ),
  site('joint of a brick', POSITIVE('Joint width'), () =>
    assignSurfaceTreatment(STORY_CLADDING, runningBond({ joint: 0 })),
  ),
]
