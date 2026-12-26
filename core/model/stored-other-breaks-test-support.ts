// The stored values outside the roofs, porches, and bays that break a rule: openings, walls,
// lengths, names, the site, the floors, finishes, stairs, chimneys, and underlays.

import { FIXTURE_DOOR_TYPE, FIXTURE_IDS } from '../commands/testing/extensions-fixture'
import type { ElementRef } from '../elements/element-ref'
import { elementRefOf } from '../elements/element-ref-test-support'
import { roomIdFromRecord } from '../topology/room-ids'
import { createChimney, createDimension, createOpening, createStair, createWall } from './factories'
import { groundFloorOf, itemOf, storedBreak, type StoredBreak } from './stored-break-test-support'
import type { Opening, Project } from './types'

const ids = FIXTURE_IDS
const ADDED_OPENING = 'opening-added'
const CLEAR_OF_THE_DOOR_MM = 500
const IN_THE_MAIN_BAY_MM = 2900
/** Drawn at the start of the wall, clear of the main door. */
const BEFORE_THE_MAIN_WALL_MM = -500
const NARROWER_THAN_ANY_OPENING_MM = 10
const BEYOND_A_HUNDRED_METERS_MM = 200_000
const HIGHER_THAN_THE_WALLS_MM = 3000
const PAST_THE_POLE = 95
const PAST_THE_DATE_LINE = 190
/** 49 mm under the upper floor of the fixture, which lies at 3000. */
const INTO_THE_UPPER_FLOOR_MM = 2951
const CLEAR_OF_THE_WALLS = { x: -5000, y: -5000 }

type Change = (project: Project) => void

function element(kind: string, id: string): ElementRef[] {
  return [{ kind, id }]
}

function addedOpening(overrides: Partial<Opening>): Change {
  const created = createOpening({
    id: ADDED_OPENING,
    type: FIXTURE_DOOR_TYPE,
    hostWallId: ids.mainWall,
    position: CLEAR_OF_THE_DOOR_MM,
  })
  return (project) => {
    groundFloorOf(project).openings.push({ ...created, ...overrides })
  }
}

const mainOpening = (project: Project) => itemOf(groundFloorOf(project).openings, ids.mainOpening)
const furniture = (project: Project) => itemOf(groundFloorOf(project).furniture, ids.furniture)
const underlay = (project: Project) => itemOf(groundFloorOf(project).underlays, ids.mainUnderlay)
const chimney = (project: Project) => itemOf(project.chimneys, ids.mainChimney)
const roomRecord = (project: Project) => itemOf(project.roomRecords, ids.mainRoomRecord)

const OPENING_PLACE_BREAKS = [
  storedBreak('opening/host-wall', 'an opening on no wall', {
    change: addedOpening({ hostWallId: 'wall-nobody' }),
    elements: element('opening', ADDED_OPENING),
  }),
  storedBreak('opening/no-overlap', 'a door on a bay', {
    change: addedOpening({ position: IN_THE_MAIN_BAY_MM }),
    elements: [...element('opening', ADDED_OPENING), ...element('bay', ids.mainBay)],
  }),
  storedBreak('opening/within-wall', 'an opening before the start of its wall', {
    change: addedOpening({ position: BEFORE_THE_MAIN_WALL_MM }),
    elements: element('opening', ADDED_OPENING),
  }),
  storedBreak('opening/minimum-width', 'an opening 10 mm wide', {
    change: addedOpening({ width: NARROWER_THAN_ANY_OPENING_MM }),
    elements: element('opening', ADDED_OPENING),
  }),
  storedBreak('opening/head-below-wall-top', 'an opening 3000 mm high', {
    change: addedOpening({ height: HIGHER_THAN_THE_WALLS_MM }),
    elements: element('opening', ADDED_OPENING),
  }),
]

/** A break of one value of an element that the fixture holds. */
function onElement<Name extends StoredBreak['rule']>(
  rule: Name,
  what: string,
  faulty: ElementRef & { readonly change: Change },
): StoredBreak<Name> {
  const { kind, id, change } = faulty
  return storedBreak(rule, what, { change, elements: element(kind, id) })
}

const mainDoor = (change: Change) => ({ kind: 'opening', id: ids.mainOpening, change })
const theFurniture = (change: Change) => ({ kind: 'furniture', id: ids.furniture, change })
const theRoom = (change: Change) => ({
  ...elementRefOf(roomIdFromRecord(ids.mainRoomRecord)),
  change,
})

const LENGTH_BREAKS = [
  onElement('length/positive', 'a wall of no thickness', {
    kind: 'wall',
    id: 'wall-thin',
    change: (project) => {
      const end = { x: CLEAR_OF_THE_WALLS.x, y: 0 }
      const wall = createWall(CLEAR_OF_THE_WALLS, end, { id: 'wall-thin', thickness: 0 })
      groundFloorOf(project).walls.push(wall)
    },
  }),
  onElement(
    'length/positive',
    'furniture of no width',
    theFurniture((project) => {
      furniture(project).footprint.width = 0
    }),
  ),
  onElement(
    'length/positive',
    'furniture of no depth',
    theFurniture((project) => {
      furniture(project).footprint.depth = 0
    }),
  ),
  onElement(
    'length/positive',
    'furniture of no height',
    theFurniture((project) => {
      furniture(project).height = 0
    }),
  ),
  onElement(
    'length/non-negative',
    'furniture below the floor',
    theFurniture((project) => {
      furniture(project).elevationZ = -1
    }),
  ),
  onElement(
    'length/positive',
    'an opening of no height',
    mainDoor((project) => {
      mainOpening(project).height = 0
    }),
  ),
  onElement(
    'length/non-negative',
    'a sill below the floor',
    mainDoor((project) => {
      mainOpening(project).sillHeight = -1
    }),
  ),
  onElement(
    'length/non-negative',
    'a negative projection',
    mainDoor((project) => {
      mainOpening(project).projection = -1
    }),
  ),
  onElement(
    'length/positive',
    'a room with no ceiling height',
    theRoom((project) => {
      roomRecord(project).ceilingHeight = 0
    }),
  ),
  onElement(
    'length/positive',
    'a room with a ceiling below its floor',
    theRoom((project) => {
      roomRecord(project).ceilingHeight = -1
    }),
  ),
]

/** A break of a value that belongs to no element: a floor, a name, the site, or a finish. */
function onNoElement<Name extends StoredBreak['rule']>(
  rule: Name,
  what: string,
  change: Change,
): StoredBreak<Name> {
  return storedBreak(rule, what, { change, elements: [] })
}

const NO_ELEMENT_BREAKS = [
  onNoElement('floor/height', 'a floor with no ceiling height', (project) => {
    itemOf(project.floors, ids.upperFloor).defaultCeilingHeight = 0
  }),
  onNoElement('floor/story-fit', 'a ceiling that reaches into the floor above', (project) => {
    groundFloorOf(project).defaultCeilingHeight = INTO_THE_UPPER_FLOOR_MM
  }),
  onNoElement('name/not-empty', 'a blank project name', (project) => {
    project.meta.name = '   '
  }),
  onNoElement('name/not-empty', 'a blank floor name', (project) => {
    groundFloorOf(project).name = ''
  }),
  onNoElement('name/not-empty', 'a blank scene name', (project) => {
    project.environmentScenes = (project.environmentScenes ?? []).map((scene) =>
      scene.id === ids.mainScene ? { ...scene, name: ' ' } : scene,
    )
  }),
  onNoElement('site/location', 'a latitude past the pole', (project) => {
    project.site = { ...project.site, latLong: { latitude: PAST_THE_POLE, longitude: 0 } }
  }),
  onNoElement('site/location', 'a longitude past the date line', (project) => {
    project.site = { ...project.site, latLong: { latitude: 0, longitude: PAST_THE_DATE_LINE } }
  }),
  onNoElement('site/timezone', 'a timezone that no computer knows', (project) => {
    project.site = { ...project.site, timezone: 'Eastern' }
  }),
  onNoElement('site/ground-level', 'ground 200 m up', (project) => {
    project.site = { ...project.site, gradeElevation: BEYOND_A_HUNDRED_METERS_MM }
  }),
  onNoElement('paint/readable-color', 'a finish color that is no hex color', (project) => {
    for (const finish of Object.values(project.paint ?? {})) {
      if (finish.kind === 'solid') finish.color = { ...finish.color, srgbHex: 'tan' }
    }
  }),
]

function addedStair(fromFloorId: string): Change {
  const connection = { fromFloorId, toFloorId: ids.groundFloor }
  return (project) => {
    project.stairs.push(createStair({ id: 'stair-added', connection }))
  }
}

const theStair = (change: Change) => ({ kind: 'stair', id: 'stair-added', change })
const theChimney = (change: Change) => ({ kind: 'chimney', id: ids.mainChimney, change })
const theUnderlay = (change: Change) => ({ kind: 'underlay', id: ids.mainUnderlay, change })

const STRUCTURE_BREAKS = [
  onElement('wall/minimum-length', 'a wall of no length', {
    kind: 'wall',
    id: 'wall-added',
    change: (project) => {
      const wall = createWall(CLEAR_OF_THE_WALLS, CLEAR_OF_THE_WALLS, { id: 'wall-added' })
      groundFloorOf(project).walls.push(wall)
    },
  }),
  onElement('dimension/minimum-length', 'a dimension of no length', {
    kind: 'dimension',
    id: 'dimension-added',
    change: (project) => {
      const ends = { start: CLEAR_OF_THE_WALLS, end: CLEAR_OF_THE_WALLS }
      groundFloorOf(project).dimensions.push(createDimension({ id: 'dimension-added', ...ends }))
    },
  }),
  onElement(
    'stair/floor-above',
    'a stair from the top floor',
    theStair(addedStair(ids.upperFloor)),
  ),
  onElement('stair/floor-above', 'a stair from no floor', theStair(addedStair('floor-nobody'))),
  onElement(
    'chimney/footprint-measure',
    'a chimney of no width',
    theChimney((project) => {
      chimney(project).width = 0
    }),
  ),
  onElement(
    'chimney/height-above-roof',
    'a chimney that ends below the roof',
    theChimney((project) => {
      chimney(project).heightAboveRoof = -1
    }),
  ),
  onElement(
    'underlay/calibration',
    'an underlay with no scale',
    theUnderlay((project) => {
      underlay(project).placement.millimetersPerPixel = 0
    }),
  ),
  onElement(
    'underlay/opacity',
    'an underlay opacity of two',
    theUnderlay((project) => {
      underlay(project).opacity = 2
    }),
  ),
  storedBreak('chimney/no-overlap', 'two stacks in one place', {
    change: (project) => {
      const position = { x: 0, y: 0 }
      const baseFloorId = ids.groundFloor
      project.chimneys?.push(createChimney({ id: 'chimney-added', position, baseFloorId }))
    },
    elements: [...element('chimney', ids.mainChimney), ...element('chimney', 'chimney-added')],
  }),
]

export const STORED_OTHER_BREAKS = [
  ...OPENING_PLACE_BREAKS,
  ...LENGTH_BREAKS,
  ...NO_ELEMENT_BREAKS,
  ...STRUCTURE_BREAKS,
]
