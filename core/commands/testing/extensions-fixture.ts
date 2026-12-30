// A project document for the test that every command keeps `extensions` and
// unknown keys (design spec 2026-11-14, section 5.4). Every object whose schema
// type carries `extensions`, and the root, holds an `extensions` value and the
// unknown key `x-unknown-probe`. Most collections hold a main object and a spare
// so a sample command can remove the spare and leave the main object to check.

import { colorFromHex } from '../../color/color'
import type { EnvironmentScene } from '../../model/environment-scene'
import {
  createChimney,
  createDimension,
  createEmptyProject,
  createFloor,
  createOpening,
  createStair,
  createUnderlay,
  createFurnitureInstance,
  createWall,
} from '../../model/factories'
import { solidTreatment, surfaceKey, type SurfaceRef } from '../../model/paint'
import { createPorch } from '../../porch/create-porch'
import { boxRoof } from './box-roof'
import { fixtureBays } from './bay-fixture'
import { fixtureFinishRegions } from './finish-region-fixture'
import type { Porch } from '../../model/porch'
import type { Roof } from '../../model/roof'
import type { Site } from '../../model/site'
import type {
  Chimney,
  Dimension,
  Floor,
  Opening,
  Project,
  ProjectPalette,
  RoomRecord,
  Stair,
  Underlay,
  Wall,
} from '../../model/types'

/** The unknown key the fixture plants on every object that carries `extensions`. */
export const UNKNOWN_PROBE_KEY = 'x-unknown-probe'

const EXTENSION_NAMESPACE = 'org.example.probe'

/** The side wall has a construction profile, so that profile sets its thickness. */
const SIDE_WALL_PROFILE = 'platform-framed-drywall'

/** The ids the fixture uses, for building command parameters against it. */
export const FIXTURE_IDS = {
  groundFloor: 'floor-ground',
  upperFloor: 'floor-upper',
  mainWall: 'wall-main',
  sideWall: 'wall-side',
  mainOpening: 'opening-main',
  sideOpening: 'opening-side',
  mainUnderlay: 'underlay-main',
  spareUnderlay: 'underlay-spare',
  mainDimension: 'dimension-main',
  spareDimension: 'dimension-spare',
  furniture: 'furniture-main',
  mainRoof: 'roof-main',
  spareRoof: 'roof-spare',
  mainStair: 'stair-main',
  spareStair: 'stair-spare',
  mainScene: 'scene-main',
  spareScene: 'scene-spare',
  mainPalette: 'palette-main',
  sparePalette: 'palette-spare',
  obstruction: 'obstruction-main',
  mainChimney: 'chimney-main',
  spareChimney: 'chimney-spare',
  mainPorch: 'porch-main',
  mainPorchSteps: 'porch-main-steps',
  sparePorch: 'porch-spare',
  mainBay: 'bay-main',
  spareBay: 'bay-spare',
  roomKey: 'room:wall-main|wall-side',
  mainRoomRecord: 'room-record-main',
  spareRoomRecord: 'room-record-spare',
  mainFinishRegion: 'finish-region-main',
} as const

/** A painted surface of the fixture: the left face of the main wall. */
export const PAINTED_SURFACE: SurfaceRef = {
  kind: 'wall-face',
  wallId: FIXTURE_IDS.mainWall,
  side: 'left',
}

export const FIXTURE_PERIOD = 'victorian'
export const FIXTURE_STYLE_ID = 'queen-anne'
export const FIXTURE_DOOR_TYPE = 'single-swing-door'
export const FIXTURE_COLOR_HEX = '#9aa583'
export const FIXTURE_FINISH_ID = 'matte'

export const MAIN_WALL_LENGTH_MM = 4000
export const SIDE_WALL_LENGTH_MM = 3000
export const UPPER_FLOOR_ELEVATION_MM = 3000
const OPENING_POSITION_MM = 1500
const DIMENSION_LENGTH_MM = 2500
const DIMENSION_OFFSET_MM = 300
const UNDERLAY_WIDTH_PX = 800
const UNDERLAY_HEIGHT_PX = 600
const FURNITURE_WIDTH_MM = 900
const FURNITURE_DEPTH_MM = 600
const FURNITURE_X_MM = 2000
const FURNITURE_Y_MM = 1500
const STAIR_SPARE_X_MM = 2500
const ROOM_CEILING_HEIGHT_MM = 2900
const SITE_LATITUDE = 42.36
const SITE_LONGITUDE = -71.06
const OBSTRUCTION_EDGE_MM = 5000
const OBSTRUCTION_HEIGHT_MM = 8000
const CHIMNEY_SPARE_X_MM = 6000
/** The extent of the fixture's porches. */
export const PORCH_LENGTH_MM = 3000
export const PORCH_DEPTH_MM = 1500
export const PORCH_DECK_DROP_MM = 300
const PORCH_SPARE_OFFSET_MM = 6000
const FIXTURE_SCENE_TIME = '2026-06-21T12:00'
const ROOF_PITCH = 0.5
const ROOF_OVERHANG_MM = 400
const ROOF_SPARE_OFFSET_MM = 6000
const FIXTURE_OPENING_LIGHT_TIME = '2026-01-05T09:15'

/** Adds an `extensions` value and the unknown probe key, both naming the carrier. */
function probed<T extends object>(value: T, carrier: string): T {
  return {
    ...value,
    extensions: { [EXTENSION_NAMESPACE]: { carrier, tags: ['kept', carrier] } },
    [UNKNOWN_PROBE_KEY]: { carrier },
  }
}

function walls(): Wall[] {
  const { mainWall, sideWall } = FIXTURE_IDS
  const origin = { x: 0, y: 0 }
  const side = createWall(origin, { x: 0, y: SIDE_WALL_LENGTH_MM }, { id: sideWall })
  return [
    probed(createWall(origin, { x: MAIN_WALL_LENGTH_MM, y: 0 }, { id: mainWall }), mainWall),
    probed({ ...side, constructionProfile: SIDE_WALL_PROFILE }, sideWall),
  ]
}

function opening(id: string, hostWallId: string, entrance?: true): Opening {
  const position = OPENING_POSITION_MM
  const created = createOpening({ type: FIXTURE_DOOR_TYPE, hostWallId, position, id })
  return probed(entrance === undefined ? created : { ...created, entrance }, id)
}

function underlay(id: string): Underlay {
  const image = { scope: 'project', contentHash: `hash-${id}` } as const
  const created = createUnderlay({ image, width: UNDERLAY_WIDTH_PX, height: UNDERLAY_HEIGHT_PX })
  return probed({ ...created, id }, id)
}

function dimension(id: string, offset: number): Dimension {
  const end = { x: DIMENSION_LENGTH_MM, y: 0 }
  return probed(createDimension({ start: { x: 0, y: 0 }, end, offset, id }), id)
}

function roof(id: string, westXMm: number): Roof {
  const options = {
    westMm: westXMm,
    widthMm: MAIN_WALL_LENGTH_MM,
    depthMm: SIDE_WALL_LENGTH_MM,
    pitch: ROOF_PITCH,
    overhang: ROOF_OVERHANG_MM,
  }
  return probed(boxRoof(id, options), id)
}

export const PORCH_FLIGHT_WIDTH_MM = 1000
export const PORCH_FLIGHT_TREAD_DEPTH_MM = 280

/** A porch of the fixture. The main porch has one flight, on its west edge. */
function porch(id: string, westXMm: number): Porch {
  const east = westXMm + PORCH_LENGTH_MM
  const edges = [
    { id: 'porch-edge-south', start: { x: westXMm, y: 0 } },
    { id: 'porch-edge-east', start: { x: east, y: 0 } },
    { id: 'porch-edge-north', start: { x: east, y: PORCH_DEPTH_MM }, kind: 'attached' as const },
    { id: 'porch-edge-west', start: { x: westXMm, y: PORCH_DEPTH_MM } },
  ]
  const steps =
    id === FIXTURE_IDS.mainPorch
      ? [
          {
            id: FIXTURE_IDS.mainPorchSteps,
            edgeId: 'porch-edge-west',
            position: PORCH_DEPTH_MM / 2,
            width: PORCH_FLIGHT_WIDTH_MM,
            treadDepth: PORCH_FLIGHT_TREAD_DEPTH_MM,
          },
        ]
      : []
  return probed(createPorch({ id, edges, deckDrop: PORCH_DECK_DROP_MM, steps }), id)
}

function groundFloor(): Floor {
  const ids = FIXTURE_IDS
  const floor = createFloor('Ground', { id: ids.groundFloor, walls: walls() })
  return probed(
    {
      ...floor,
      periodOverride: FIXTURE_PERIOD,
      styleOverride: { styleId: FIXTURE_STYLE_ID },
      openings: [
        opening(ids.mainOpening, ids.mainWall, true),
        opening(ids.sideOpening, ids.sideWall),
      ],
      underlays: [underlay(ids.mainUnderlay), underlay(ids.spareUnderlay)],
      dimensions: [
        dimension(ids.mainDimension, 0),
        dimension(ids.spareDimension, DIMENSION_OFFSET_MM),
      ],
      roofs: [roof(ids.mainRoof, 0), roof(ids.spareRoof, ROOF_SPARE_OFFSET_MM)],
      porches: [porch(ids.mainPorch, 0), porch(ids.sparePorch, PORCH_SPARE_OFFSET_MM)],
      bays: fixtureBays(ids, probed),
      furniture: [
        createFurnitureInstance({
          assetRef: { scope: 'user', contentHash: 'hash-furniture' },
          position: { x: FURNITURE_X_MM, y: FURNITURE_Y_MM },
          footprint: { width: FURNITURE_WIDTH_MM, depth: FURNITURE_DEPTH_MM },
          id: ids.furniture,
          fit: 'stretch',
        }),
      ],
    },
    ids.groundFloor,
  )
}

function upperFloor(): Floor {
  const { upperFloor: id } = FIXTURE_IDS
  return probed(createFloor('Upper', { id, elevation: UPPER_FLOOR_ELEVATION_MM }), id)
}

function stair(id: string, x: number): Stair {
  const connection = { fromFloorId: FIXTURE_IDS.groundFloor, toFloorId: FIXTURE_IDS.upperFloor }
  return probed(createStair({ connection, position: { x, y: 0 }, id }), id)
}

function chimney(id: string, x: number): Chimney {
  const position = { x, y: 0 }
  const created = createChimney({ position, baseFloorId: FIXTURE_IDS.groundFloor, id })
  return probed(created, id)
}

function scene(id: string): EnvironmentScene {
  const weather = probed({ summary: 'clear', cloudCover: 0 }, `${id}/weather`)
  return probed({ id, name: `Scene ${id}`, observedAt: FIXTURE_SCENE_TIME, weather }, id)
}

function palette(id: string): ProjectPalette {
  const colors = [{ name: 'Sage', color: colorFromHex(FIXTURE_COLOR_HEX) }]
  return probed({ id, name: `Palette ${id}`, periods: [FIXTURE_PERIOD], colors }, id)
}

function roomRecord(id: string, anchor: { x: number; y: number }): RoomRecord {
  const boundary = [{ wallId: FIXTURE_IDS.mainWall, side: 'positive' as const }]
  return probed(
    {
      id,
      floorId: FIXTURE_IDS.groundFloor,
      boundary,
      anchor,
      name: `Record ${id}`,
      purpose: 'parlor',
      subPurpose: 'Front parlor',
      periodOverride: FIXTURE_PERIOD,
      styleOverride: { styleId: FIXTURE_STYLE_ID },
      ceilingHeight: ROOM_CEILING_HEIGHT_MM,
    },
    id,
  )
}

function site(): Site {
  const edge = OBSTRUCTION_EDGE_MM
  const footprint = [
    { x: 0, y: 0 },
    { x: edge, y: 0 },
    { x: edge, y: edge },
  ]
  return {
    latLong: { latitude: SITE_LATITUDE, longitude: SITE_LONGITUDE },
    northBearing: 0,
    gradeElevation: -600,
    obstructions: [{ id: FIXTURE_IDS.obstruction, footprint, height: OBSTRUCTION_HEIGHT_MM }],
    timezone: 'America/New_York',
  }
}

/** A fresh fixture document; every call returns a new, unshared object graph. */
export function createExtensionsFixture(): Project {
  const ids = FIXTURE_IDS
  const empty = createEmptyProject({
    name: 'Probe house',
    units: 'metric',
    period: FIXTURE_PERIOD,
    style: { styleId: FIXTURE_STYLE_ID },
    appVersion: '0.0.0',
  })
  return probed(
    {
      ...empty,
      meta: probed(empty.meta, 'meta'),
      floors: [groundFloor(), upperFloor()],
      stairs: [stair(ids.mainStair, 0), stair(ids.spareStair, STAIR_SPARE_X_MM)],
      chimneys: [chimney(ids.mainChimney, 0), chimney(ids.spareChimney, CHIMNEY_SPARE_X_MM)],
      environmentScenes: [scene(ids.mainScene), scene(ids.spareScene)],
      roomRecords: [
        roomRecord(ids.mainRoomRecord, { x: FURNITURE_X_MM, y: FURNITURE_Y_MM }),
        roomRecord(ids.spareRoomRecord, { x: STAIR_SPARE_X_MM, y: FURNITURE_Y_MM }),
      ],
      palettes: [palette(ids.mainPalette), palette(ids.sparePalette)],
      finishRegions: fixtureFinishRegions(ids, probed),
      paint: {
        [surfaceKey(PAINTED_SURFACE)]: solidTreatment(
          colorFromHex(FIXTURE_COLOR_HEX),
          FIXTURE_FINISH_ID,
        ),
      },
      site: site(),
      openingLight: probed({ observedAt: FIXTURE_OPENING_LIGHT_TIME }, 'OpeningLight'),
    },
    'root',
  )
}
