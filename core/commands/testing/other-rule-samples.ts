// The commands that break the rules that belong to no one family: the measures of a chimney, the
// delta of a move, a floor that the document does not have, and an opening that the floor does
// not hold.

import { addPorch } from '../handlers/porch-commands'
import { addRoofs } from '../handlers/roof-commands'
import { setChimney } from '../handlers/chimney-commands'
import { setSiteGradeElevation } from '../handlers/site-commands'
import { translateElements } from '../handlers/element-commands'
import { setOpeningProjection } from '../handlers/opening-commands'
import { boxRoof } from './box-roof'
import { FIXTURE_IDS } from './extensions-fixture'
import { entry } from './rule-breaking-entry'
import { samplePorch } from '../../porch/porch-samples-test-support'

const ids = FIXTURE_IDS
const BEYOND_A_HUNDRED_METERS_MM = 200_000
const NO_SUCH_FLOOR = 'floor-nobody'
const SAMPLE_PROJECTION_MM = 300

export const OTHER_RULE_SAMPLES = [
  entry('chimney/footprint-measure', () => setChimney(ids.mainChimney, { width: 0 })),
  entry('chimney/footprint-measure', () => setChimney(ids.mainChimney, { depth: 0 })),
  entry('chimney/height-above-roof', () => setChimney(ids.mainChimney, { heightAboveRoof: -1 })),
  entry('element/translation-finite', () =>
    translateElements([{ kind: 'wall', id: ids.mainWall }], { x: Number.NaN, y: 0 }),
  ),
  entry('element/translation-finite', () =>
    translateElements([{ kind: 'wall', id: ids.mainWall }], { x: 0, y: Number.POSITIVE_INFINITY }),
  ),
  entry('floor/missing', () => addPorch(NO_SUCH_FLOOR, samplePorch({ id: 'porch-added' }))),
  entry('floor/missing', () => addRoofs(NO_SUCH_FLOOR, [boxRoof('roof-added')])),
  entry('site/ground-level', () => setSiteGradeElevation(BEYOND_A_HUNDRED_METERS_MM)),
  entry('site/ground-level', () => setSiteGradeElevation(Number.NaN)),
  entry('opening/not-on-floor', () =>
    setOpeningProjection(ids.groundFloor, 'opening-nobody', SAMPLE_PROJECTION_MM),
  ),
]
