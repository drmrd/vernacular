// One command for each rule name that breaks that rule on the schema fixture, and one for each
// place a handler checks a length. The sweep in rule-breaking-samples.test.ts dispatches each of
// them and expects the rejection of the rule. A rule that a cycle names is added to the table in
// the same step that names it, so a name that RuleName does not list yet does not compile.

import type { RuleName } from '../../model/rejection'
import type { Project } from '../../model/types'
import { setWallThickness } from '../handlers/wall-commands'
import { resizeFurniture, setFurnitureHeight } from '../handlers/furniture-commands'
import { setFurnitureElevation } from '../handlers/furniture-elevation-and-fit-commands'
import { resizeOpening, resizeOpeningEdge } from '../handlers/opening-commands'
import { setRoomCeilingHeight } from '../handlers/room-commands'
import type { ProjectCommand } from '../project-command-map'
import { FIXTURE_IDS } from './extensions-fixture'

const ids = FIXTURE_IDS
const FLOOR = ids.groundFloor
const VALID_WIDTH_MM = 900
const VALID_HEIGHT_MM = 2000
const NEGATIVE_MM = -1

/** A command that breaks one rule, built from the document it is dispatched to. */
export type RuleBreakingSample = (project: Project) => ProjectCommand

/** A command that breaks the rule `rule`. Fails to compile for a name that RuleName lacks. */
function entry<Name extends RuleName>(
  rule: Name,
  command: RuleBreakingSample,
): { readonly rule: Name; readonly command: RuleBreakingSample } {
  return { rule, command }
}

/** The command that breaks each rule that has a sample, one entry for each rule name. */
export const RULE_BREAKING_SAMPLES = [
  entry('length/positive', () => setWallThickness(FLOOR, ids.mainWall, 0)),
  entry('length/non-negative', () => setFurnitureElevation(FLOOR, ids.furniture, NEGATIVE_MM)),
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
const ROOM = { roomId: ids.roomKey, recordId: ids.mainRoomRecord }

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

/** Every handler check of a length: ten of them, over wall, furniture, opening, and room. */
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
  site('set room ceiling height', POSITIVE('Ceiling height'), () => setRoomCeilingHeight(ROOM, 0)),
]
