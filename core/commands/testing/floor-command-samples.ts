// Sample parameters for the commands that act on the objects of one floor:
// walls, underlays, openings, furniture, dimensions, roofs, and the multi-entity
// transforms. Built against the ids of the extensions fixture.

import {
  createDimension,
  createFurnitureInstance,
  createOpening,
  createUnderlay,
  createWall,
} from '../../model/factories'
import type { Porch, PorchEdge, PorchSteps } from '../../model/porch'
import type { PorchRoofFormChange } from '../../porch/porch-roof-form'
import type { FurnitureFootprint, Point, Project } from '../../model/types'
import * as dimensions from '../handlers/dimension-commands'
import * as furniture from '../handlers/furniture-commands'
import * as furnitureElevationAndFit from '../handlers/furniture-elevation-and-fit-commands'
import * as openings from '../handlers/opening-commands'
import * as porches from '../handlers/porch-commands'
import type { PorchParameters } from '../handlers/porch-commands'
import * as roofs from '../handlers/roof-commands'
import * as transforms from '../handlers/transform-commands'
import * as underlays from '../handlers/underlay-commands'
import * as walls from '../handlers/wall-commands'
import {
  FIXTURE_DOOR_TYPE,
  FIXTURE_IDS,
  MAIN_WALL_LENGTH_MM,
  PORCH_DECK_DROP_MM,
  PORCH_DEPTH_MM,
  PORCH_FLIGHT_TREAD_DEPTH_MM,
  PORCH_FLIGHT_WIDTH_MM,
  PORCH_LENGTH_MM,
  SIDE_WALL_LENGTH_MM,
} from './extensions-fixture'
import { samplePorch } from '../../porch/porch-samples-test-support'
import { boxRoof } from './box-roof'
import { BAY_SAMPLES } from './bay-command-samples'
import type { CommandSamples } from './project-command-samples'

const ids = FIXTURE_IDS
const floor = ids.groundFloor
const STEP_MM = 250
const MANSARD_PITCH = 3
const MANSARD_OVERHANG_MM = 60
const MANSARD_BREAK_HEIGHT_MM = 600
const MANSARD_PITCH_ABOVE = 0.25
const NEW_WALL_THICKNESS_MM = 150
const ADDED_OPENING_POSITION_MM = 500
const MOVED_OPENING_POSITION_MM = 1200
const RESIZED_OPENING_WIDTH_MM = 900
const RESIZED_OPENING_HEIGHT_MM = 2100
const RESIZED_OPENING_POSITION_MM = 1550
const UNDERLAY_SIDE_PX = 400
const UNDERLAY_SCALE_MM_PER_PX = 5
const UNDERLAY_OPACITY = 0.5
const FURNITURE_SIDE_MM = 700
const FURNITURE_HEIGHT_MM = 900
const FURNITURE_ROTATION_DEGREES = 45
const FURNITURE_ELEVATION_MM = 1800
const QUARTER_TURN_RADIANS = Math.PI / 2
const ADDED_ROOF_PITCH = 0.5
const ADDED_ROOF_OVERHANG_MM = 300
const ADDED_ROOF_SOUTH_MM = 20_000
const EDITED_ROOF_PITCH = 0.75
const EDITED_ROOF_OVERHANG_MM = 300
const EDITED_ROOF_RAKE_OVERHANG_MM = 200
const EDITED_ROOF_PLATE_HEIGHT_MM = 2800
const EDITED_ROOF_BREAK_HEIGHT_MM = 1000
const EDITED_ROOF_PITCH_ABOVE = 0.25

/** A fresh point one step from the origin, so no sample shares an object with the document. */
function step(): Point {
  return { x: STEP_MM, y: STEP_MM }
}

const WALL_SAMPLES: CommandSamples<walls.WallCommands> = {
  [walls.ADD_WALL]: () =>
    walls.addWall(floor, { x: MAIN_WALL_LENGTH_MM, y: 0 }, { x: MAIN_WALL_LENGTH_MM, y: STEP_MM })
      .params,
  [walls.MOVE_WALL_ENDPOINT]: () =>
    walls.moveWallEndpoint(floor, ids.mainWall, 'end', {
      x: MAIN_WALL_LENGTH_MM + STEP_MM,
      y: 0,
    }).params,
  [walls.SET_WALL_THICKNESS]: () =>
    walls.setWallThickness(floor, ids.mainWall, NEW_WALL_THICKNESS_MM).params,
}

const UNDERLAY_SAMPLES: CommandSamples<underlays.UnderlayCommands> = {
  [underlays.PLACE_UNDERLAY]: () => {
    const image = { scope: 'project', contentHash: 'hash-underlay-added' } as const
    const size = { width: UNDERLAY_SIDE_PX, height: UNDERLAY_SIDE_PX }
    return underlays.placeUnderlay(floor, createUnderlay({ image, ...size })).params
  },
  [underlays.CALIBRATE_UNDERLAY]: () =>
    underlays.calibrateUnderlay(floor, ids.mainUnderlay, {
      offset: step(),
      millimetersPerPixel: UNDERLAY_SCALE_MM_PER_PX,
      rotation: QUARTER_TURN_RADIANS,
    }).params,
  [underlays.MOVE_UNDERLAY]: () => underlays.moveUnderlay(floor, ids.mainUnderlay, step()).params,
  [underlays.SET_UNDERLAY_OPACITY]: () =>
    underlays.setUnderlayOpacity(floor, ids.mainUnderlay, UNDERLAY_OPACITY).params,
  [underlays.SET_UNDERLAY_VISIBILITY]: () =>
    underlays.setUnderlayVisibility(floor, ids.mainUnderlay, false).params,
  [underlays.REMOVE_UNDERLAY]: () => underlays.removeUnderlay(floor, ids.spareUnderlay).params,
}

const RESIZED_OPENING = {
  width: RESIZED_OPENING_WIDTH_MM,
  height: RESIZED_OPENING_HEIGHT_MM,
  sillHeight: 0,
}

const SAMPLE_OPENING_PROJECTION_MM = 350

const OPENING_SAMPLES: CommandSamples<openings.OpeningCommands> = {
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
  [openings.REMOVE_OPENING]: () => openings.removeOpening(floor, ids.sideOpening).params,
}

function squareFootprint(): FurnitureFootprint {
  return { width: FURNITURE_SIDE_MM, depth: FURNITURE_SIDE_MM }
}

const FURNITURE_SAMPLES: CommandSamples<
  furniture.FurnitureCommands & furnitureElevationAndFit.FurnitureElevationAndFitCommands
> = {
  [furniture.PLACE_FURNITURE]: () =>
    furniture.placeFurniture(
      floor,
      createFurnitureInstance({
        assetRef: { scope: 'user', contentHash: 'hash-furniture-added' },
        position: step(),
        footprint: squareFootprint(),
        id: 'furniture-added',
      }),
    ).params,
  [furniture.MOVE_FURNITURE]: () => furniture.moveFurniture(floor, ids.furniture, step()).params,
  [furniture.ROTATE_FURNITURE]: () =>
    furniture.rotateFurniture(floor, ids.furniture, FURNITURE_ROTATION_DEGREES).params,
  [furniture.RESIZE_FURNITURE]: () =>
    furniture.resizeFurniture(floor, ids.furniture, squareFootprint()).params,
  [furniture.SET_FURNITURE_HEIGHT]: () =>
    furniture.setFurnitureHeight(floor, ids.furniture, FURNITURE_HEIGHT_MM).params,
  [furniture.SET_FURNITURE_NAME]: () =>
    furniture.setFurnitureName(floor, ids.furniture, 'Settee').params,
  [furnitureElevationAndFit.SET_FURNITURE_ELEVATION]: () =>
    furnitureElevationAndFit.setFurnitureElevation(floor, ids.furniture, FURNITURE_ELEVATION_MM)
      .params,
  [furnitureElevationAndFit.SET_FURNITURE_FIT]: () =>
    furnitureElevationAndFit.setFurnitureFit(floor, ids.furniture, 'contain').params,
  [furniture.REMOVE_FURNITURE]: () => furniture.removeFurniture(floor, ids.furniture).params,
}

const DIMENSION_SAMPLES: CommandSamples<dimensions.DimensionCommands> = {
  [dimensions.ADD_DIMENSION]: () =>
    dimensions.addDimension(
      floor,
      createDimension({ start: { x: 0, y: 0 }, end: { x: 0, y: SIDE_WALL_LENGTH_MM } }),
    ).params,
  [dimensions.REMOVE_DIMENSION]: () => dimensions.removeDimension(floor, ids.spareDimension).params,
}

function addedRoof() {
  return boxRoof('roof-added', {
    southMm: ADDED_ROOF_SOUTH_MM,
    widthMm: MAIN_WALL_LENGTH_MM,
    depthMm: SIDE_WALL_LENGTH_MM,
    pitch: ADDED_ROOF_PITCH,
    overhang: ADDED_ROOF_OVERHANG_MM,
  })
}

/** The main roof's box outline moved one step south, so the sample changes the document. */
function shiftedMainRoofOutline() {
  return boxRoof(ids.mainRoof, {
    southMm: STEP_MM,
    widthMm: MAIN_WALL_LENGTH_MM,
    depthMm: SIDE_WALL_LENGTH_MM,
  }).outline
}

const ROOF_SAMPLES: CommandSamples<roofs.RoofCommands> = {
  [roofs.ADD_ROOFS]: () => roofs.addRoofs(floor, [addedRoof()]).params,
  [roofs.REMOVE_ROOF]: () => roofs.removeRoof(floor, ids.spareRoof).params,
  [roofs.SET_ROOF_OUTLINE]: () =>
    roofs.setRoofOutline(floor, ids.mainRoof, shiftedMainRoofOutline()).params,
  [roofs.SET_ROOF_EDGE_KIND]: () =>
    roofs.setRoofEdgeKinds(floor, ids.mainRoof, { [`${ids.mainRoof}-east`]: 'gable' }).params,
  [roofs.SET_ROOF_PARAMETERS]: () =>
    roofs.setRoofParameters(floor, ids.mainRoof, {
      pitch: EDITED_ROOF_PITCH,
      overhang: EDITED_ROOF_OVERHANG_MM,
      rakeOverhang: EDITED_ROOF_RAKE_OVERHANG_MM,
      plateHeight: EDITED_ROOF_PLATE_HEIGHT_MM,
    }).params,
  [roofs.SET_ROOF_EDGE_GUTTERS]: () =>
    roofs.setRoofEdgeGutters(floor, ids.mainRoof, {
      [`${ids.mainRoof}-east`]: { kind: 'box', width: 200, depth: 125, liner: 'terne' },
    }).params,
  [roofs.SET_ROOF_FORM]: () =>
    roofs.setRoofForm(floor, ids.mainRoof, {
      kinds: { [`${ids.mainRoof}-east`]: 'gable', [`${ids.mainRoof}-west`]: 'gable' },
      parameters: {
        pitch: EDITED_ROOF_PITCH,
        overhang: EDITED_ROOF_OVERHANG_MM,
        rakeOverhang: EDITED_ROOF_RAKE_OVERHANG_MM,
        plateHeight: EDITED_ROOF_PLATE_HEIGHT_MM,
        profile: {
          breaks: [{ height: EDITED_ROOF_BREAK_HEIGHT_MM, pitchAbove: EDITED_ROOF_PITCH_ABOVE }],
        },
      },
    }).params,
}

/** The main porch's rectangle widened by one step, so the sample changes the document. */
function widenedMainPorchOutline(): PorchEdge[] {
  const east = PORCH_LENGTH_MM + STEP_MM
  return [
    { id: 'porch-edge-south', start: { x: 0, y: 0 }, kind: 'open' },
    { id: 'porch-edge-east', start: { x: east, y: 0 }, kind: 'open' },
    { id: 'porch-edge-north', start: { x: east, y: PORCH_DEPTH_MM }, kind: 'attached' },
    { id: 'porch-edge-west', start: { x: 0, y: PORCH_DEPTH_MM }, kind: 'open' },
  ]
}

/** The fixture porch's deck dropped one step further, so the sample changes the document. */
function deeperDeckParameters(): PorchParameters {
  return { deckDrop: PORCH_DECK_DROP_MM + STEP_MM }
}

/** The fixture's main porch; throws when the fixture lost it. */
function mainPorchOf(project: Project): Porch {
  const porch = project.floors
    .find((candidate) => candidate.id === floor)
    ?.porches?.find((candidate) => candidate.id === ids.mainPorch)
  if (!porch) throw new Error('The fixture has a main porch')
  return porch
}

/** One flight on the first open edge of the main porch (south), which holds no flight yet. */
function flightOnMainPorch(project: Project): PorchSteps {
  const edge = mainPorchOf(project).outline.find((candidate) => candidate.kind === 'open')
  if (!edge) throw new Error('The fixture main porch has an open edge')
  return {
    id: 'steps-added',
    edgeId: edge.id,
    position: PORCH_LENGTH_MM / 2,
    width: PORCH_FLIGHT_WIDTH_MM,
    treadDepth: PORCH_FLIGHT_TREAD_DEPTH_MM,
  }
}

/** The main porch's own outline with a steep roof that carries a break, so the sample adds a roof. */
function mansardChangeOfMainPorch(project: Project): PorchRoofFormChange {
  const porch = mainPorchOf(project)
  const profile = { breaks: [{ height: MANSARD_BREAK_HEIGHT_MM, pitchAbove: MANSARD_PITCH_ABOVE }] }
  return {
    outline: porch.outline,
    roof: { pitch: MANSARD_PITCH, overhang: MANSARD_OVERHANG_MM, profile },
  }
}

const PORCH_SAMPLES: CommandSamples<porches.PorchCommands> = {
  [porches.ADD_PORCH]: () => porches.addPorch(floor, samplePorch({ id: 'porch-added' })).params,
  [porches.REMOVE_PORCH]: () => porches.removePorch(floor, ids.sparePorch).params,
  [porches.SET_PORCH_OUTLINE]: () =>
    porches.setPorchOutline(floor, ids.mainPorch, widenedMainPorchOutline()).params,
  [porches.SET_PORCH_PARAMETERS]: () =>
    porches.setPorchParameters(floor, ids.mainPorch, deeperDeckParameters()).params,
  [porches.SET_PORCH_ROOF_FORM]: (project) =>
    porches.setPorchRoofForm(floor, ids.mainPorch, mansardChangeOfMainPorch(project)).params,
  [porches.SET_PORCH_STEPS]: (project) =>
    porches.setPorchSteps(floor, ids.mainPorch, [flightOnMainPorch(project)]).params,
  [porches.ADD_PORCH_STEPS]: (project) =>
    porches.addPorchSteps(floor, ids.mainPorch, flightOnMainPorch(project)).params,
  [porches.REMOVE_PORCH_STEPS]: () =>
    porches.removePorchSteps(floor, ids.mainPorch, ids.mainPorchSteps).params,
}

const SELECTION = [ids.mainWall, ids.mainDimension]

const TRANSFORM_SAMPLES: CommandSamples<transforms.TransformCommands> = {
  [transforms.ROTATE_ENTITIES]: () =>
    transforms.rotateEntities([...SELECTION], { x: 0, y: 0 }, QUARTER_TURN_RADIANS).params,
  [transforms.PASTE_ENTITIES]: () => {
    const wall = createWall(step(), { x: SIDE_WALL_LENGTH_MM, y: STEP_MM }, { id: 'wall-pasted' })
    const pasted = { walls: [wall], openings: [], dimensions: [], ids: [wall.id] }
    return transforms.pasteEntities(floor, pasted).params
  },
}

/** Sample parameters for every command type that acts on the objects of floors, keyed by command type. */
export const FLOOR_COMMAND_SAMPLES = {
  ...WALL_SAMPLES,
  ...UNDERLAY_SAMPLES,
  ...OPENING_SAMPLES,
  ...FURNITURE_SAMPLES,
  ...DIMENSION_SAMPLES,
  ...ROOF_SAMPLES,
  ...PORCH_SAMPLES,
  ...BAY_SAMPLES,
  ...TRANSFORM_SAMPLES,
}
