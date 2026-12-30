// Sample parameters for the commands that act on the openings of one floor, built against the ids
// of the extensions fixture.

import { createOpening } from '../../model/factories'
import * as openings from '../handlers/opening-commands'
import { FIXTURE_DOOR_TYPE, FIXTURE_IDS } from './extensions-fixture'
import type { CommandSamples } from './project-command-samples'

const ids = FIXTURE_IDS
const floor = ids.groundFloor
const ADDED_OPENING_POSITION_MM = 500
const MOVED_OPENING_POSITION_MM = 1200
const RESIZED_OPENING_WIDTH_MM = 900
const RESIZED_OPENING_HEIGHT_MM = 2100
const RESIZED_OPENING_POSITION_MM = 1550
const SAMPLE_OPENING_PROJECTION_MM = 350
const SAMPLE_SILL_HEIGHT_MM = 150

const RESIZED_OPENING = {
  width: RESIZED_OPENING_WIDTH_MM,
  height: RESIZED_OPENING_HEIGHT_MM,
  sillHeight: 0,
}

export const OPENING_SAMPLES: CommandSamples<openings.OpeningCommands> = {
  [openings.PLACE_OPENING]: () =>
    openings.placeOpening(
      floor,
      createOpening({
        type: FIXTURE_DOOR_TYPE,
        hostWallId: ids.mainWall,
        position: ADDED_OPENING_POSITION_MM,
        id: 'opening-added',
      }),
    ).params,
  [openings.MOVE_OPENING]: () =>
    openings.moveOpening(floor, ids.mainOpening, MOVED_OPENING_POSITION_MM).params,
  [openings.RESIZE_OPENING]: () =>
    openings.resizeOpening(floor, ids.mainOpening, { ...RESIZED_OPENING }).params,
  [openings.RESIZE_OPENING_EDGE]: () =>
    openings.resizeOpeningEdge(
      floor,
      ids.mainOpening,
      RESIZED_OPENING_WIDTH_MM,
      RESIZED_OPENING_POSITION_MM,
    ).params,
  [openings.FLIP_OPENING]: () => openings.flipOpening(floor, ids.mainOpening, 'hinge').params,
  [openings.SET_OPENING_TYPE]: () =>
    openings.setOpeningType(floor, ids.mainOpening, 'double-swing-door').params,
  [openings.SET_OPENING_PROJECTION]: () =>
    openings.setOpeningProjection(floor, ids.mainOpening, SAMPLE_OPENING_PROJECTION_MM).params,
  [openings.SET_OPENING_SILL_OR_LINTEL]: () =>
    openings.setOpeningSillOrLintel(floor, ids.mainOpening, {
      part: 'sill',
      value: { kind: 'stone', height: SAMPLE_SILL_HEIGHT_MM },
    }).params,
  [openings.REMOVE_OPENING]: () => openings.removeOpening(floor, ids.sideOpening).params,
}
