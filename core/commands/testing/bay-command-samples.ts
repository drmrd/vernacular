// Sample parameters for the commands that act on the bays of one floor, built against the ids
// of the extensions fixture. The fixture's main bay, a canted bay at 45 degrees, stands on the
// main wall from 2000 to 3800, past the opening of that wall, which runs from 1050 to 1950. The
// spare bay, a box bay, stands on the side wall.

import { sampleBoxBay } from '../../bay/bay-test-support'
import type { BayFacetWindow } from '../../model/bay'
import type { Project } from '../../model/types'
import * as bays from '../handlers/bay-commands'
import { FIXTURE_IDS } from './extensions-fixture'
import type { CommandSamples } from './project-command-samples'

const ids = FIXTURE_IDS
const ADDED_BAY_POSITION_MM = 600
const ADDED_BAY_WIDTH_MM = 600
const ADDED_BAY_DEPTH_MM = 400
const DEEPER_BAY_DEPTH_MM = 500
const MOVED_BAY_POSITION_MM = 2950
const FRONT_FACET = 1
const TALLER_WINDOW_HEIGHT_MM = 1200

/** The window of the front facet of the main bay, with the extensions it carries, made taller. */
function tallerFrontWindow(project: Project): BayFacetWindow {
  const bay = project.floors
    .flatMap((floor) => floor.bays ?? [])
    .find((candidate) => candidate.id === ids.mainBay)
  const window = bay?.facets?.[FRONT_FACET]?.window
  if (!window) throw new Error('The fixture main bay has a window on its front facet')
  return { ...window, height: TALLER_WINDOW_HEIGHT_MM }
}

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
  [bays.SET_BAY]: () =>
    bays.setBay(ids.groundFloor, ids.mainBay, { depth: DEEPER_BAY_DEPTH_MM }).params,
  [bays.MOVE_BAY]: () => bays.moveBay(ids.groundFloor, ids.mainBay, MOVED_BAY_POSITION_MM).params,
  [bays.SET_BAY_FACET_WINDOWS]: (project) =>
    bays.setBayFacetWindows(ids.groundFloor, ids.mainBay, [
      { facet: FRONT_FACET, window: tallerFrontWindow(project) },
    ]).params,
  [bays.SET_BAY_TYPE]: () => bays.setBayType(ids.groundFloor, ids.mainBay, 'box-bay').params,
}
