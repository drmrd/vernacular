// Sample parameters for the commands that act on the bays of one floor, built against the ids
// of the extensions fixture. The fixture's main bay stands on the main wall from 2400 to 3600,
// its opening from 1050 to 1950, and the spare bay on the side wall.

import { sampleBoxBay } from '../../bay/bay-test-support'
import * as bays from '../handlers/bay-commands'
import { FIXTURE_IDS } from './extensions-fixture'
import type { CommandSamples } from './project-command-samples'

const ids = FIXTURE_IDS
const ADDED_BAY_POSITION_MM = 600
const ADDED_BAY_WIDTH_MM = 600
const ADDED_BAY_DEPTH_MM = 400

export const BAY_SAMPLES: CommandSamples<bays.BayCommands> = {
  [bays.ADD_BAY]: () =>
    bays.addBay(
      ids.groundFloor,
      sampleBoxBay({
        id: 'bay-added',
        hostWallId: ids.mainWall,
        position: ADDED_BAY_POSITION_MM,
        width: ADDED_BAY_WIDTH_MM,
        depth: ADDED_BAY_DEPTH_MM,
      }),
    ).params,
}
