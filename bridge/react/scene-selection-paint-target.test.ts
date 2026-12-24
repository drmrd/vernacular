import { describe, it, expect } from 'vitest'
import { PerspectiveCamera, Raycaster, sceneOnce } from '../../engine/testing'

import {
  linePath,
  colorFromHex,
  exteriorRegionRef,
  planToWorld,
  roomSurfaceRef,
  type FurnitureSceneNode,
  type RoomSceneNode,
  type WallSceneNode,
} from '../../core'
import { createPerceivedColorStore } from '../perceived-color/perceived-color-store'
import { createSelectionStore } from '../selection/selection-store'
import { createSurfaceSelectionStore } from '../selection/surface-selection-store'
import { commitSelectionAt } from './scene-selection'
import { CANVAS_CENTER, centerClick, clickAt, pickIn, stubCanvas } from './scene-pick-test-support'
import type { OpeningSceneNode, Point, SceneGraph, SurfaceRef } from '../../core'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'
import { elementRefOf } from '../../core/elements/element-ref-test-support'

// One pick decides both what a click selects and what it paints (ADR-0056, ADR-0224): the
// nearest object that is not faded takes the click, and an object with no paintable face
// leaves no paint target and no color sample. Every click here is the canvas centre.

const FLOOR_ID = 'g'
const ROOM_SIDE = 4000
const WALL_THICKNESS = 200
const WALL_HEIGHT = 2400
const MIDDLE = ROOM_SIDE / 2
const OVERHEAD = 5000
const STANDOFF = 3000
const EYE_HEIGHT = 1500
const BELOW_CEILING = 1000
const WINDOW = { width: 900, height: 1200, sill: 900 }
const CHAIR_CORNER = 1000
const CHAIR_SPAN = 600
const CHAIR_TOP: Point = { x: CHAIR_CORNER + CHAIR_SPAN / 3, y: CHAIR_CORNER + CHAIR_SPAN / 2 }
const CLEAR_SPOT: Point = { x: 3000, y: 2500 }
const TEE_BAR = 2000
const TEE_LEG = 1000
const TEE: Point = { x: TEE_BAR / 2, y: 0 }

const CEILING_REF = roomSurfaceRef('room-ceiling', { id: 'room:r1', floorId: FLOOR_ID })
const LEFT_FACE: SurfaceRef = { kind: 'wall-face', wallId: 'far', side: 'left' }
const CENTRE_NDC = { x: 0, y: 0 }

const square: Point[] = [
  { x: 0, y: 0 },
  { x: ROOM_SIDE, y: 0 },
  { x: ROOM_SIDE, y: ROOM_SIDE },
  { x: 0, y: ROOM_SIDE },
]

const wallBetween = (id: string, start: Point, end: Point): SceneGraph['walls'][number] =>
  sceneNode<WallSceneNode>({
    id,
    kind: 'wall',
    floorId: FLOOR_ID,
    path: linePath(start, end),
    thickness: WALL_THICKNESS,
    height: WALL_HEIGHT,
  })

const roomNode = (id: string, polygon: Point[], ceilingHeight?: number) =>
  sceneNode<RoomSceneNode>({
    id,
    kind: 'room' as const,
    floorId: FLOOR_ID,
    polygon,
    clearPolygon: polygon,
    area: 1,
    ...(ceilingHeight === undefined ? {} : { ceilingHeight }),
  })

const graphOf = (parts: Partial<SceneGraph>): SceneGraph =>
  sceneGraph({
    nodes: [{ id: `floor:${FLOOR_ID}`, kind: 'floor', name: 'Ground', elevation: 0 }],
    walls: [],
    rooms: [],
    underlays: [],
    openings: [],
    dimensions: [],
    stairs: [],
    furniture: [],
    ...parts,
  })

const chair: SceneGraph['furniture'][number] = sceneNode<FurnitureSceneNode>({
  id: 'furniture:chair',
  kind: 'furniture',
  floorId: FLOOR_ID,
  footprintCorners: [
    { x: CHAIR_CORNER, y: CHAIR_CORNER },
    { x: CHAIR_CORNER + CHAIR_SPAN, y: CHAIR_CORNER },
    { x: CHAIR_CORNER + CHAIR_SPAN, y: CHAIR_CORNER + CHAIR_SPAN },
    { x: CHAIR_CORNER, y: CHAIR_CORNER + CHAIR_SPAN },
  ],
  elevationZ: 0,
  height: 900,
  assetRef: { scope: 'user', contentHash: 'hash-of-a-test-piece' },
})

const windowOpening: OpeningSceneNode = sceneNode<OpeningSceneNode>({
  id: 'opening:window',
  kind: 'opening',
  floorId: FLOOR_ID,
  type: 'double-hung-window',
  hostWallId: 'near',
  center: { x: MIDDLE, y: 0 },
  along: { x: 1, y: 0 },
  normal: { x: 0, y: 1 },
  width: WINDOW.width,
  height: WINDOW.height,
  sillHeight: WINDOW.sill,
  hostThickness: WALL_THICKNESS,
  orientation: { hinge: 'start', facing: 'positive' },
})

/** A closed square room with a ceiling, its near wall along plan y = 0. */
const closedRoom = (parts: Partial<SceneGraph> = {}): SceneGraph =>
  graphOf({
    walls: [
      wallBetween('wall:near', { x: 0, y: 0 }, { x: ROOM_SIDE, y: 0 }),
      wallBetween('wall:right', { x: ROOM_SIDE, y: 0 }, { x: ROOM_SIDE, y: ROOM_SIDE }),
      wallBetween('wall:far', { x: ROOM_SIDE, y: ROOM_SIDE }, { x: 0, y: ROOM_SIDE }),
      wallBetween('wall:left', { x: 0, y: ROOM_SIDE }, { x: 0, y: 0 }),
    ],
    rooms: [roomNode('room:r1', square, WALL_HEIGHT)],
    ...parts,
  })

/** A bar wall with a partition teed up from its middle: a solid junction fill at the tee. */
const teeJunction = (): SceneGraph =>
  graphOf({
    walls: [
      wallBetween('wall:bar', { x: 0, y: 0 }, { x: TEE_BAR, y: 0 }),
      wallBetween('wall:leg', TEE, { x: TEE.x, y: TEE_LEG }),
    ],
    rooms: [
      roomNode('room:a', [{ x: 0, y: 0 }, TEE, { x: TEE.x, y: TEE_LEG }, { x: 0, y: TEE_LEG }]),
      roomNode('room:b', [
        TEE,
        { x: TEE_BAR, y: 0 },
        { x: TEE_BAR, y: TEE_LEG },
        { x: TEE.x, y: TEE_LEG },
      ]),
    ],
  })

/** A plan point and the height above the floor it stands at. */
type Spot = readonly [Point, number]

function cameraLooking([from, fromHeight]: Spot, [at, atHeight]: Spot) {
  const eye = planToWorld(from, fromHeight)
  const target = planToWorld(at, atHeight)
  const camera = new PerspectiveCamera(50, 1, 1, 100000)
  camera.position.set(eye.x, eye.y, eye.z)
  camera.lookAt(target.x, target.y, target.z)
  camera.updateMatrixWorld(true)
  return camera
}

const lookingDownAt = (plan: Point) => cameraLooking([plan, OVERHEAD], [plan, 0])

/** A click to commit, with fresh stores, and `pick` to say what it lands on. */
function clickSession({
  camera,
  event,
  pick,
}: {
  camera: PerspectiveCamera
  event: PointerEvent
  pick: ReturnType<typeof pickIn>
}) {
  const selection = createSelectionStore()
  const surfaceSelection = createSurfaceSelectionStore()
  const perceivedColor = createPerceivedColorStore()
  const run = (): void =>
    commitSelectionAt(event, {
      domElement: stubCanvas(),
      camera,
      raycaster: new Raycaster(),
      pick,
      selection,
      surfaceSelection,
      perceivedColor,
    })
  return { selection, surfaceSelection, perceivedColor, run }
}

/** A click session over a built scene. `earlier` leaves the state an earlier face click left. */
function click(
  graph: SceneGraph,
  camera: PerspectiveCamera,
  event = clickAt(CANVAS_CENTER, CANVAS_CENTER),
) {
  const root = sceneOnce(graph).root
  root.updateMatrixWorld(true)
  const session = clickSession({ camera, event, pick: pickIn(root) })
  const earlier = (): void => {
    session.surfaceSelection.select(LEFT_FACE)
    session.perceivedColor.resolveSample({ surface: LEFT_FACE, color: colorFromHex('#a1b2c3') })
  }
  return { ...session, earlier }
}

describe('commitSelectionAt on an object with no paintable face', () => {
  it('selects furniture, leaves the floor behind it untargeted, and drops the earlier sample', () => {
    const session = click(closedRoom({ furniture: [chair] }), lookingDownAt(CHAIR_TOP))
    session.earlier()

    session.run()

    expect(session.selection.getSelectedIds()).toEqual(new Set(['furniture:chair']))
    expect(session.surfaceSelection.getActiveSurface()).toEqual(LEFT_FACE)
    expect(session.perceivedColor.getRequest()).toBeNull()
    expect(session.perceivedColor.getSample()).toBeNull()
  })

  it('selects furniture without a perceived-color store mounted', () => {
    const root = sceneOnce(closedRoom({ furniture: [chair] })).root
    root.updateMatrixWorld(true)
    const selection = createSelectionStore()
    const surfaceSelection = createSurfaceSelectionStore()

    commitSelectionAt(clickAt(CANVAS_CENTER, CANVAS_CENTER), {
      domElement: stubCanvas(),
      camera: lookingDownAt(CHAIR_TOP),
      raycaster: new Raycaster(),
      pick: pickIn(root),
      selection,
      surfaceSelection,
    })

    expect(selection.getSelectedIds()).toEqual(new Set(['furniture:chair']))
    expect(surfaceSelection.getActiveSurface()).toBeNull()
  })

  it('selects the opening and changes no paint target when the click lands on glass in a solid wall', () => {
    const aim = WINDOW.sill + WINDOW.height / 2
    const camera = cameraLooking([{ x: MIDDLE, y: -STANDOFF }, aim], [{ x: MIDDLE, y: 0 }, aim])
    const session = click(closedRoom({ openings: [windowOpening] }), camera)
    session.earlier()

    session.run()

    expect(session.selection.getSelectedIds()).toEqual(new Set(['opening:window']))
    expect(session.surfaceSelection.getActiveSurface()).toEqual(LEFT_FACE)
    expect(session.perceivedColor.getRequest()).toBeNull()
    expect(session.perceivedColor.getSample()).toBeNull()
  })
})

describe('commitSelectionAt on a ceiling', () => {
  it('selects the room, makes its ceiling the paint target, and requests a sample of it', () => {
    const camera = cameraLooking([CLEAR_SPOT, BELOW_CEILING], [CLEAR_SPOT, WALL_HEIGHT])
    const session = click(closedRoom(), camera)

    session.run()

    expect(session.selection.getSelectedIds()).toEqual(new Set(['room:r1']))
    expect(session.surfaceSelection.getActiveSurface()).toEqual(CEILING_REF)
    expect(session.perceivedColor.getRequest()).toEqual({ surface: CEILING_REF, ndc: CENTRE_NDC })
  })
})

describe('commitSelectionAt on a junction fill and on empty space', () => {
  it('clears the selection and keeps the paint target when the click lands on a junction fill', () => {
    const session = click(teeJunction(), lookingDownAt(TEE))
    session.selection.select(elementRefOf('wall:bar'))
    session.earlier()

    session.run()

    expect(session.selection.getSelectedIds()).toEqual(new Set())
    expect(session.surfaceSelection.getActiveSurface()).toEqual(LEFT_FACE)
  })

  it('leaves the selection as it was when a modifier click lands on a junction fill', () => {
    const event = clickAt(CANVAS_CENTER, CANVAS_CENTER, true)
    const session = click(teeJunction(), lookingDownAt(TEE), event)
    session.selection.select(elementRefOf('wall:bar'))

    session.run()

    expect(session.selection.getSelectedIds()).toEqual(new Set(['wall:bar']))
  })

  it('clears the selection and keeps the paint target when the click lands on empty space', () => {
    // A level ray from the lawn away from the room strikes nothing at all.
    const away = cameraLooking(
      [{ x: MIDDLE, y: -STANDOFF }, EYE_HEIGHT],
      [{ x: MIDDLE, y: -2 * STANDOFF }, EYE_HEIGHT],
    )
    const session = click(closedRoom(), away)
    session.selection.select(elementRefOf('room:r1'))
    session.earlier()

    session.run()

    expect(session.selection.getSelectedIds()).toEqual(new Set())
    expect(session.surfaceSelection.getActiveSurface()).toEqual(LEFT_FACE)
  })
})

/** A click whose pick gives the far wall and `surface`, as a click on that face of it does. */
const clickOnFarWall = (surface: SurfaceRef) =>
  clickSession({
    camera: lookingDownAt(CLEAR_SPOT),
    event: centerClick(),
    pick: () => ({ element: elementRefOf('wall:far'), surface }),
  })

describe('commitSelectionAt on an outdoor face of a wall', () => {
  describe.each(['left', 'right'] as const)('on the %s side', (side) => {
    const wholeSide: SurfaceRef = { kind: 'wall-face', wallId: 'far', side }

    it.each([
      { when: 'on the first click', selected: [] },
      { when: 'on a click on the already selected wall', selected: ['wall:far'] },
    ])('makes the whole side active and samples it, $when', ({ selected }) => {
      const session = clickOnFarWall(exteriorRegionRef('far', side))
      for (const key of selected) session.selection.select(elementRefOf(key))

      session.run()

      expect(session.surfaceSelection.getActiveSurface()).toStrictEqual(wholeSide)
      expect(session.perceivedColor.getRequest()).toEqual({ surface: wholeSide, ndc: CENTRE_NDC })
    })
  })

  it('keeps a region of a wall face that is not the outdoor one', () => {
    const lowerBand: SurfaceRef = {
      kind: 'wall-face',
      wallId: 'far',
      side: 'left',
      region: 'wainscot',
    }
    const session = clickOnFarWall(lowerBand)

    session.run()

    expect(session.surfaceSelection.getActiveSurface()).toEqual(lowerBand)
    expect(session.perceivedColor.getRequest()).toEqual({ surface: lowerBand, ndc: CENTRE_NDC })
  })
})
