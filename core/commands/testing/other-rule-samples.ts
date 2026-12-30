// The commands that break the rules that belong to no one family, with one command or more for
// each rule. The schema fixture is the project that they are sent against.

import { addPorch } from '../handlers/porch-commands'
import { addRoofs } from '../handlers/roof-commands'
import { addChimney, setChimney } from '../handlers/chimney-commands'
import { setSiteGradeElevation, setSiteLocation, setSiteTimezone } from '../handlers/site-commands'
import { translateElements } from '../handlers/element-commands'
import {
  placeOpening,
  setOpeningProjection,
  setOpeningSillOrLintel,
} from '../handlers/opening-commands'
import { addDimension } from '../handlers/dimension-commands'
import { addStair } from '../handlers/stair-commands'
import { renameProject, setFloorCeilingHeight, setStoryHeight } from '../handlers/project-commands'
import { calibrateUnderlay, setUnderlayOpacity } from '../handlers/underlay-commands'
import { assignSurfaceTreatment } from '../handlers/paint-commands'
import { addWall, setWallThickness } from '../handlers/wall-commands'
import {
  createChimney,
  createDimension,
  createOpening,
  createStair,
  createUnderlay,
} from '../../model/factories'
import { boxRoof } from './box-roof'
import { runningBond } from './brick-bond-fixture'
import {
  FIXTURE_DOOR_TYPE,
  FIXTURE_IDS,
  MAIN_WALL_LENGTH_MM,
  SIDE_WALL_LENGTH_MM,
} from './extensions-fixture'
import { entry } from './rule-breaking-entry'
import { samplePorch } from '../../porch/porch-samples-test-support'

const ids = FIXTURE_IDS
const BEYOND_A_HUNDRED_METERS_MM = 200_000
const NO_SUCH_FLOOR = 'floor-nobody'
const SAMPLE_PROJECTION_MM = 300
const SAMPLE_POSITION_MM = 500
const IN_THE_MAIN_BAY_MM = 2900
const ON_THE_MAIN_OPENING_MM = 1500
const BEYOND_THE_MAIN_WALL_MM = 5000
const CLEAR_OF_THE_WALLS = { x: -5000, y: -5000 }
/** 49 mm under the upper floor of the fixture, which lies at 3000. */
const INTO_THE_UPPER_FLOOR_MM = 2951
const SAMPLE_STORY_HEIGHT_MM = 3000
const JOINT_THICKER_THAN_A_COURSE_MM = 80
const TYPED_THICKNESS_MM = 300

const OPENING_ON_NO_WALL = createOpening({
  id: 'opening-added',
  type: FIXTURE_DOOR_TYPE,
  hostWallId: 'wall-nobody',
  position: SAMPLE_POSITION_MM,
})

const OPENING_IN_THE_BAY = createOpening({
  id: 'opening-added',
  type: FIXTURE_DOOR_TYPE,
  hostWallId: FIXTURE_IDS.mainWall,
  position: IN_THE_MAIN_BAY_MM,
})

const OPENING_ON_AN_OPENING = createOpening({
  id: 'opening-added',
  type: FIXTURE_DOOR_TYPE,
  hostWallId: FIXTURE_IDS.mainWall,
  position: ON_THE_MAIN_OPENING_MM,
})

const NARROWER_THAN_ANY_OPENING_MM = 10

const TOO_NARROW_OPENING = createOpening({
  id: 'opening-too-narrow',
  type: FIXTURE_DOOR_TYPE,
  hostWallId: FIXTURE_IDS.mainWall,
  position: SAMPLE_POSITION_MM,
  width: NARROWER_THAN_ANY_OPENING_MM,
})

const OPENING_PAST_THE_END = createOpening({
  id: 'opening-added',
  type: FIXTURE_DOOR_TYPE,
  hostWallId: FIXTURE_IDS.mainWall,
  position: BEYOND_THE_MAIN_WALL_MM,
})

const DIMENSION_OF_NO_LENGTH = createDimension({
  id: 'dimension-of-no-length',
  start: CLEAR_OF_THE_WALLS,
  end: CLEAR_OF_THE_WALLS,
})

const STAIR_FROM_THE_TOP_FLOOR = createStair({
  id: 'stair-from-the-top',
  connection: { fromFloorId: FIXTURE_IDS.upperFloor, toFloorId: FIXTURE_IDS.groundFloor },
})

const PLACEMENT_WITH_NO_SCALE = {
  ...createUnderlay({
    image: { scope: 'project', contentHash: 'deadbeef' },
    width: 1024,
    height: 768,
  }).placement,
  millimetersPerPixel: 0,
}

const ROOF_ON_THE_MAIN_ROOF = boxRoof('roof-added', {
  widthMm: MAIN_WALL_LENGTH_MM,
  depthMm: SIDE_WALL_LENGTH_MM,
})

const STACK_ON_THE_MAIN_STACK = createChimney({
  id: 'chimney-added',
  position: { x: 0, y: 0 },
  baseFloorId: FIXTURE_IDS.groundFloor,
})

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
  entry('opening/not-on-floor', () =>
    setOpeningSillOrLintel(ids.groundFloor, 'opening-nobody', {
      part: 'sill',
      value: { kind: 'none' },
    }),
  ),
  entry('opening/host-wall', () => placeOpening(ids.groundFloor, OPENING_ON_NO_WALL)),
  entry('opening/no-overlap', () => placeOpening(ids.groundFloor, OPENING_IN_THE_BAY)),
  entry('opening/no-overlap', () => placeOpening(ids.groundFloor, OPENING_ON_AN_OPENING)),
  entry('opening/within-wall', () => placeOpening(ids.groundFloor, OPENING_PAST_THE_END)),
  entry('opening/minimum-width', () => placeOpening(ids.groundFloor, TOO_NARROW_OPENING)),
  entry('wall/minimum-length', () =>
    addWall(ids.groundFloor, CLEAR_OF_THE_WALLS, CLEAR_OF_THE_WALLS),
  ),
  entry('wall/thickness-from-profile', () =>
    setWallThickness(ids.groundFloor, ids.sideWall, TYPED_THICKNESS_MM),
  ),
  entry('dimension/minimum-length', () => addDimension(ids.groundFloor, DIMENSION_OF_NO_LENGTH)),
  entry('stair/floor-above', () => addStair(STAIR_FROM_THE_TOP_FLOOR)),
  entry('name/not-empty', () => renameProject('   ')),
  entry('underlay/calibration', () =>
    calibrateUnderlay(ids.groundFloor, ids.mainUnderlay, PLACEMENT_WITH_NO_SCALE),
  ),
  entry('underlay/opacity', () => setUnderlayOpacity(ids.groundFloor, ids.mainUnderlay, 2)),
  entry('site/location', () => setSiteLocation({ latitude: 95, longitude: 0 })),
  entry('site/timezone', () => setSiteTimezone('Eastern')),
  entry('floor/height', () => setFloorCeilingHeight(ids.groundFloor, 0)),
  entry('floor/story-fit', () => setFloorCeilingHeight(ids.groundFloor, INTO_THE_UPPER_FLOOR_MM)),
  entry('floor/no-floor-above', () => setStoryHeight(ids.upperFloor, SAMPLE_STORY_HEIGHT_MM)),
  entry('roof/distinct-footprint', () => addRoofs(ids.groundFloor, [ROOF_ON_THE_MAIN_ROOF])),
  entry('chimney/no-overlap', () => addChimney(STACK_ON_THE_MAIN_STACK)),
  entry('brick/joint-fits', () =>
    assignSurfaceTreatment(
      { kind: 'story-exterior', floorId: ids.groundFloor },
      runningBond({ joint: JOINT_THICKER_THAN_A_COURSE_MM }),
    ),
  ),
]
