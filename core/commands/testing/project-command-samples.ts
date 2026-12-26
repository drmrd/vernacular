// Sample parameters for the commands that act on the project as a whole: the
// project and its list of floors, palettes, rooms, stairs, paint, the site, the
// environment scenes, and the opening light. Built against the ids of the
// extensions fixture.

import { colorFromHex } from '../../color/color'
import { createChimney, createStair } from '../../model/factories'
import { solidTreatment } from '../../model/paint'
import type { Project } from '../../model/types'
import * as chimneys from '../handlers/chimney-commands'
import * as elements from '../handlers/element-commands'
import * as scenes from '../handlers/environment-scene-commands'
import * as entrance from '../handlers/entrance-commands'
import * as regions from '../handlers/finish-region-commands'
import * as lights from '../handlers/opening-light-commands'
import * as paint from '../handlers/paint-commands'
import * as palettes from '../handlers/palette-commands'
import * as projects from '../handlers/project-commands'
import * as rooms from '../handlers/room-commands'
import * as sites from '../handlers/site-commands'
import * as stairs from '../handlers/stair-commands'
import { ROOM_RECORD_ID_PREFIX } from '../../topology/room-ids'
import {
  FIXTURE_COLOR_HEX,
  FIXTURE_FINISH_ID,
  FIXTURE_IDS,
  PAINTED_SURFACE,
  UPPER_FLOOR_ELEVATION_MM,
} from './extensions-fixture'
import { wainscotParts } from './finish-region-fixture'

/** Builds the parameters of each command type of a part of the project map from a fixture document. */
export type CommandSamples<Part> = {
  readonly [Type in keyof Part]: (project: Project) => Part[Type]
}

const ids = FIXTURE_IDS
const NEW_CEILING_HEIGHT_MM = 2700
const ELEVATION_STEP_MM = 200
const NEW_UPPER_ELEVATION_MM = UPPER_FLOOR_ELEVATION_MM + ELEVATION_STEP_MM
// The ground floor lies at 0, so its story height is the elevation of the upper floor.
const NEW_STORY_HEIGHT_MM = NEW_UPPER_ELEVATION_MM
const STAIR_POSITION_MM = 600
const STAIR_ROTATION_RADIANS = Math.PI / 2
const CHIMNEY_HEIGHT_ABOVE_ROOF_MM = 1200
const NORTH_BEARING_RADIANS = 0.785
const SITE_LATITUDE = 40.71
const SITE_LONGITUDE = -74.01
const GRADE_ELEVATION_MILLIMETERS = -450
const OBSTRUCTION_EDGE_MM = 3000
const OBSTRUCTION_HEIGHT_MM = 6000
const ROOM_POLYGON_EDGE_MM = 2500

const PROJECT_SAMPLES: CommandSamples<projects.FloorAndProjectCommands> = {
  [projects.RENAME_PROJECT]: () => projects.renameProject('Renamed house').params,
  [projects.SET_UNITS]: () => projects.setUnits('imperial').params,
  [projects.ADD_FLOOR]: () => projects.addFloor('Attic').params,
  [projects.REMOVE_FLOOR]: () => projects.removeFloor(ids.upperFloor).params,
  [projects.RENAME_FLOOR]: () => projects.renameFloor(ids.groundFloor, 'Main floor').params,
  [projects.REORDER_FLOOR]: () => projects.reorderFloor(ids.upperFloor, 0).params,
  [projects.SET_FLOOR_CEILING_HEIGHT]: () =>
    projects.setFloorCeilingHeight(ids.groundFloor, NEW_CEILING_HEIGHT_MM).params,
  [projects.SET_FLOOR_ELEVATION]: () =>
    projects.setFloorElevation(ids.upperFloor, NEW_UPPER_ELEVATION_MM).params,
  [projects.SET_STORY_HEIGHT]: () =>
    projects.setStoryHeight(ids.groundFloor, NEW_STORY_HEIGHT_MM).params,
  [projects.SET_FLOOR_PERIOD]: () => projects.setFloorPeriod(ids.groundFloor, undefined).params,
  [projects.SET_FLOOR_STYLE]: () => projects.setFloorStyle(ids.groundFloor, undefined).params,
  [projects.SET_PROJECT_PERIOD]: () => projects.setProjectPeriod('edwardian').params,
  [projects.SET_PROJECT_STYLE]: () => projects.setProjectStyle(undefined).params,
}

const ENTRANCE_SAMPLES: CommandSamples<entrance.EntranceCommands> = {
  [entrance.MARK_MAIN_ENTRANCE]: () =>
    entrance.markMainEntrance(ids.groundFloor, ids.sideOpening).params,
  [entrance.CLEAR_MAIN_ENTRANCE]: () => entrance.clearMainEntrance().params,
}

const PALETTE_SAMPLES: CommandSamples<palettes.PaletteCommands> = {
  [palettes.CREATE_PROJECT_PALETTE]: () =>
    palettes.createProjectPalette({ id: 'palette-added', name: 'Added palette' }).params,
  [palettes.REMOVE_PROJECT_PALETTE]: () => palettes.removeProjectPalette(ids.sparePalette).params,
  [palettes.RENAME_PROJECT_PALETTE]: () =>
    palettes.renameProjectPalette(ids.mainPalette, 'Parlor colors').params,
  [palettes.ADD_PALETTE_COLOR]: () =>
    palettes.addPaletteColor(ids.mainPalette, { name: 'Ochre', color: colorFromHex('#c8a04a') })
      .params,
  [palettes.REMOVE_PALETTE_COLOR]: () => palettes.removePaletteColor(ids.mainPalette, 0).params,
}

const ROOM_POLYGON = [
  { x: 0, y: 0 },
  { x: ROOM_POLYGON_EDGE_MM, y: 0 },
  { x: ROOM_POLYGON_EDGE_MM, y: ROOM_POLYGON_EDGE_MM },
  { x: 0, y: ROOM_POLYGON_EDGE_MM },
]

const MAIN_ROOM_TARGET = rooms.roomTarget({
  id: `${ROOM_RECORD_ID_PREFIX}${ids.mainRoomRecord}`,
  recordId: ids.mainRoomRecord,
})

// The samples for the optional room tags clear the tag, the path that removes a key.
const ROOM_SAMPLES: CommandSamples<rooms.RoomCommands> = {
  [rooms.SET_ROOM_NAME]: () => rooms.setRoomName(MAIN_ROOM_TARGET, 'Sitting room').params,
  [rooms.SET_ROOM_CUSTOM_POLYGON]: () =>
    rooms.setRoomCustomPolygon(MAIN_ROOM_TARGET, ROOM_POLYGON).params,
  [rooms.SET_ROOM_PURPOSE]: () => rooms.setRoomPurpose(MAIN_ROOM_TARGET, undefined).params,
  [rooms.SET_ROOM_SUB_PURPOSE]: () => rooms.setRoomSubPurpose(MAIN_ROOM_TARGET, undefined).params,
  [rooms.SET_ROOM_PERIOD]: () => rooms.setRoomPeriod(MAIN_ROOM_TARGET, undefined).params,
  [rooms.SET_ROOM_STYLE]: () => rooms.setRoomStyle(MAIN_ROOM_TARGET, undefined).params,
  [rooms.SET_ROOM_CEILING_HEIGHT]: () =>
    rooms.setRoomCeilingHeight(MAIN_ROOM_TARGET, undefined).params,
}

// The walls of the fixture close no loop, so no room holds one of its room records, and an add for
// a room is refused there. The added region is one of the outside of the ground story.
const ADDED_REGION = {
  id: 'finish-region-added',
  parts: wainscotParts(),
  target: { kind: 'story-exterior' as const, floorId: ids.groundFloor },
}

const FINISH_REGION_SAMPLES: CommandSamples<regions.FinishRegionCommands> = {
  [regions.ADD_FINISH_REGION]: () =>
    regions.addFinishRegion(
      structuredClone(ADDED_REGION),
      solidTreatment(colorFromHex(FIXTURE_COLOR_HEX), FIXTURE_FINISH_ID),
    ).params,
  [regions.UPDATE_FINISH_REGION]: () =>
    regions.updateFinishRegion(ids.mainFinishRegion, { name: 'Dado' }).params,
  [regions.REMOVE_FINISH_REGION]: () => regions.removeFinishRegion(ids.mainFinishRegion).params,
  [regions.REORDER_FINISH_REGION]: () =>
    regions.reorderFinishRegion(ids.mainFinishRegion, 1).params,
}

const ADDED_STAIR = createStair({
  connection: { fromFloorId: ids.groundFloor, toFloorId: ids.upperFloor },
  id: 'stair-added',
})

const STAIR_SAMPLES: CommandSamples<stairs.StairCommands> = {
  [stairs.ADD_STAIR]: () => stairs.addStair(structuredClone(ADDED_STAIR)).params,
  [stairs.REMOVE_STAIR]: () => stairs.removeStair(ids.spareStair).params,
  [stairs.MOVE_STAIR]: () =>
    stairs.moveStair(ids.mainStair, { x: STAIR_POSITION_MM, y: STAIR_POSITION_MM }).params,
  [stairs.ROTATE_STAIR]: () => stairs.rotateStair(ids.mainStair, STAIR_ROTATION_RADIANS).params,
  [stairs.SET_STAIR_RUN_TYPE]: () => stairs.setStairRunType(ids.mainStair, 'l-turn').params,
}

const ADDED_CHIMNEY = createChimney({
  id: 'chimney-added',
  position: { x: 3000, y: 0 },
  baseFloorId: ids.groundFloor,
})

const CHIMNEY_SAMPLES: CommandSamples<chimneys.ChimneyCommands> = {
  [chimneys.ADD_CHIMNEY]: () => chimneys.addChimney(structuredClone(ADDED_CHIMNEY)).params,
  [chimneys.REMOVE_CHIMNEY]: () => chimneys.removeChimney(ids.spareChimney).params,
  [chimneys.SET_CHIMNEY]: () =>
    chimneys.setChimney(ids.mainChimney, { heightAboveRoof: CHIMNEY_HEIGHT_ABOVE_ROOF_MM }).params,
}

const ADDED_OBSTRUCTION = {
  id: 'obstruction-added',
  footprint: [
    { x: 0, y: 0 },
    { x: OBSTRUCTION_EDGE_MM, y: 0 },
    { x: 0, y: OBSTRUCTION_EDGE_MM },
  ],
  height: OBSTRUCTION_HEIGHT_MM,
}

const PAINT_AND_SITE_SAMPLES: CommandSamples<paint.PaintCommands & sites.SiteCommands> = {
  [paint.ASSIGN_SURFACE_TREATMENT]: () =>
    paint.assignSurfaceTreatment(
      { kind: 'floor', floorId: ids.groundFloor },
      solidTreatment(colorFromHex(FIXTURE_COLOR_HEX), FIXTURE_FINISH_ID),
    ).params,
  [paint.CLEAR_SURFACE_PAINT]: () => paint.clearSurfacePaint(PAINTED_SURFACE).params,
  [paint.SET_SURFACE_ENTRIES]: () =>
    paint.setSurfaceEntries(
      [
        {
          surface: { kind: 'story-exterior', floorId: ids.groundFloor },
          treatment: solidTreatment(colorFromHex(FIXTURE_COLOR_HEX), FIXTURE_FINISH_ID),
        },
        { surface: PAINTED_SURFACE },
      ],
      'Paint surfaces',
    ).params,
  [sites.SET_SITE_LOCATION]: () =>
    sites.setSiteLocation({ latitude: SITE_LATITUDE, longitude: SITE_LONGITUDE }).params,
  [sites.SET_SITE_NORTH_BEARING]: () => sites.setSiteNorthBearing(NORTH_BEARING_RADIANS).params,
  [sites.SET_SITE_GRADE_ELEVATION]: () =>
    sites.setSiteGradeElevation(GRADE_ELEVATION_MILLIMETERS).params,
  [sites.CLEAR_SITE_GRADE_ELEVATION]: () => sites.clearSiteGradeElevation().params,
  [sites.SET_SITE_TIMEZONE]: () => sites.setSiteTimezone('America/Chicago').params,
  [sites.ADD_OBSTRUCTION]: () => sites.addObstruction(structuredClone(ADDED_OBSTRUCTION)).params,
  [sites.REMOVE_OBSTRUCTION]: () => sites.removeObstruction(ids.obstruction).params,
}

const ADDED_SCENE = { id: 'scene-added', name: 'Dusk', observedAt: '2026-12-21T16:30' }

const ENVIRONMENT_SCENE_SAMPLES: CommandSamples<scenes.EnvironmentSceneCommands> = {
  [scenes.ADD_ENVIRONMENT_SCENE]: () => scenes.addEnvironmentScene({ ...ADDED_SCENE }).params,
  [scenes.REMOVE_ENVIRONMENT_SCENE]: () => scenes.removeEnvironmentScene(ids.spareScene).params,
  [scenes.RENAME_ENVIRONMENT_SCENE]: () =>
    scenes.renameEnvironmentScene(ids.mainScene, 'Winter noon').params,
}

const OPENING_LIGHT_CLOUD_COVER = 0.4

const OPENING_LIGHT_SAMPLES: CommandSamples<lights.OpeningLightCommands> = {
  [lights.SET_OPENING_LIGHT]: () =>
    lights.setOpeningLight({
      observedAt: '2026-06-21T08:00',
      weather: { cloudCover: OPENING_LIGHT_CLOUD_COVER },
    }).params,
  [lights.CLEAR_OPENING_LIGHT]: () => lights.clearOpeningLight().params,
}

const MOVED_BY = { x: 250, y: -125 }

const ELEMENT_SAMPLES: CommandSamples<elements.ElementCommands> = {
  [elements.REMOVE_ELEMENTS]: () =>
    elements.removeElements([
      { kind: 'wall', id: ids.sideWall },
      { kind: 'stair', id: ids.spareStair },
      { kind: 'chimney', id: ids.spareChimney },
      { kind: 'roof', id: ids.spareRoof },
      { kind: 'porch', id: ids.sparePorch },
    ]).params,
  [elements.TRANSLATE_ELEMENTS]: () =>
    elements.translateElements(
      [
        { kind: 'wall', id: ids.mainWall },
        { kind: 'furniture', id: ids.furniture },
        { kind: 'chimney', id: ids.mainChimney },
        { kind: 'roof', id: ids.mainRoof },
      ],
      MOVED_BY,
    ).params,
}

/** Sample parameters for every project-wide command type, keyed by command type. */
export const PROJECT_COMMAND_SAMPLES = {
  ...PROJECT_SAMPLES,
  ...ENTRANCE_SAMPLES,
  ...ELEMENT_SAMPLES,
  ...PALETTE_SAMPLES,
  ...ROOM_SAMPLES,
  ...FINISH_REGION_SAMPLES,
  ...STAIR_SAMPLES,
  ...CHIMNEY_SAMPLES,
  ...PAINT_AND_SITE_SAMPLES,
  ...ENVIRONMENT_SCENE_SAMPLES,
  ...OPENING_LIGHT_SAMPLES,
}
