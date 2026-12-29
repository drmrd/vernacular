import { describe, it, expect } from 'vitest'
import { PerspectiveCamera, Raycaster, sceneOnce } from '../../engine/testing'

import { BUILTIN_ELEMENT_BUILDERS, createSceneView } from '../../engine'
import { createPerceivedColorStore } from '../perceived-color/perceived-color-store'
import { createSelectionStore } from '../selection/selection-store'
import { createSurfaceSelectionStore } from '../selection/surface-selection-store'
import { commitSelectionAt } from './scene-selection'
import { CANVAS_CENTER, centerClick, clickAt, pickIn, stubCanvas } from './scene-pick-test-support'
import { roomSurfaceRef, type RoomSceneNode, type SceneGraph } from '../../core'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'
import { elementRefOf } from '../../core/elements/element-ref-test-support'

const SQUARE = [
  { x: 0, y: 0 },
  { x: 2000, y: 0 },
  { x: 2000, y: 2000 },
  { x: 0, y: 2000 },
]

const room: RoomSceneNode = sceneNode<RoomSceneNode>({
  id: 'room:r1',
  kind: 'room',
  floorId: 'g',
  polygon: SQUARE,
  clearPolygon: SQUARE,
  area: 2000 * 2000,
})

const ROOM_FLOOR = roomSurfaceRef('room-floor', room)

const graph: SceneGraph = sceneGraph({
  nodes: [{ id: 'floor:g', kind: 'floor', name: 'G', elevation: 0 }],
  walls: [],
  rooms: [room],
  underlays: [],
  openings: [],
  dimensions: [],
  stairs: [],
  furniture: [],
})

// A pointer event at the canvas's top-left corner. The top-down camera's field of
// view at this height spans well past the room's edges, so the ray this maps to
// sails past the floor slab and strikes nothing.
const cornerMissClick = (): PointerEvent => clickAt(0, 0)

// A camera above the room centre looking straight down at the floor slab top.
// The room centre sits at world z = -1000 (plan y maps to world -z).
function topDownCamera(): PerspectiveCamera {
  const camera = new PerspectiveCamera(50, 1, 1, 100000)
  camera.position.set(1000, 5000, -1000)
  camera.lookAt(1000, 0, -1000)
  camera.updateMatrixWorld(true)
  return camera
}

const pickTheChair = () => ({
  element: { kind: 'furniture' as const, id: 'f1' },
  surface: null,
  point: null,
})

describe('commitSelectionAt', () => {
  it("targets a room's floor surface when the click picks its slab in 3D", () => {
    const root = sceneOnce(graph).root
    root.updateMatrixWorld(true)
    const surfaceSelection = createSurfaceSelectionStore()

    commitSelectionAt(centerClick(), {
      domElement: stubCanvas(),
      camera: topDownCamera(),
      raycaster: new Raycaster(),
      pick: pickIn(root),
      selection: createSelectionStore(),
      surfaceSelection,
    })

    expect(surfaceSelection.getActiveSurface()).toEqual(ROOM_FLOOR)
  })

  it("selects the room and targets its floor surface through a scene view's pick", () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    view.update({ graph, edgeOverlay: false, showRoof: true })
    view.root.updateMatrixWorld(true)
    const selection = createSelectionStore()
    const surfaceSelection = createSurfaceSelectionStore()

    commitSelectionAt(centerClick(), {
      domElement: stubCanvas(),
      camera: topDownCamera(),
      raycaster: new Raycaster(),
      pick: view.pick,
      selection,
      surfaceSelection,
    })

    expect(selection.getSelectedIds()).toEqual(new Set(['room:r1']))
    expect(surfaceSelection.getActiveSurface()).toEqual(ROOM_FLOOR)
  })

  it('toggles a picked furniture piece into and out of the selection on a shift-click', () => {
    const selection = createSelectionStore()
    selection.select(elementRefOf('room:r1'))
    const deps = {
      domElement: stubCanvas(),
      camera: topDownCamera(),
      raycaster: new Raycaster(),
      pick: pickTheChair,
      selection,
      surfaceSelection: createSurfaceSelectionStore(),
    }

    commitSelectionAt(clickAt(CANVAS_CENTER, CANVAS_CENTER, true), deps)
    expect(selection.getSelectedIds()).toEqual(new Set(['room:r1', 'furniture:f1']))

    commitSelectionAt(clickAt(CANVAS_CENTER, CANVAS_CENTER, true), deps)
    expect(selection.getSelectedIds()).toEqual(new Set(['room:r1']))
  })

  it('requests a perceived-color sample at the same picked point when the click lands on a surface', () => {
    const root = sceneOnce(graph).root
    root.updateMatrixWorld(true)
    const surfaceSelection = createSurfaceSelectionStore()
    const selection = createSelectionStore()
    const perceivedColor = createPerceivedColorStore()

    commitSelectionAt(centerClick(), {
      domElement: stubCanvas(),
      camera: topDownCamera(),
      raycaster: new Raycaster(),
      pick: pickIn(root),
      selection,
      surfaceSelection,
      perceivedColor,
    })

    // Same surface and same NDC as the pick that resolved it: the sample is
    // taken at the point the user clicked, not at the frame centre.
    expect(perceivedColor.getRequest()).toEqual({
      surface: ROOM_FLOOR,
      ndc: { x: 0, y: 0 },
    })
    // The addition does not change the existing selection outcome.
    expect(surfaceSelection.getActiveSurface()).toEqual(ROOM_FLOOR)
    expect(selection.getSelectedIds()).toEqual(new Set(['room:r1']))
  })

  it('does not request a perceived-color sample when the click resolves no surface', () => {
    const root = sceneOnce(graph).root
    root.updateMatrixWorld(true)
    const perceivedColor = createPerceivedColorStore()

    commitSelectionAt(cornerMissClick(), {
      domElement: stubCanvas(),
      camera: topDownCamera(),
      raycaster: new Raycaster(),
      pick: pickIn(root),
      selection: createSelectionStore(),
      surfaceSelection: createSurfaceSelectionStore(),
      perceivedColor,
    })

    expect(perceivedColor.getRequest()).toBeNull()
  })

  // The readout is an optional enhancement: a caller with no perceived-color store
  // (walk mode, tests, or any host that has not wired one up) must still get the
  // existing selection behavior with no dependency on the readout feature at all.
  it('still selects the surface without throwing when perceivedColor is omitted from deps', () => {
    const root = sceneOnce(graph).root
    root.updateMatrixWorld(true)
    const surfaceSelection = createSurfaceSelectionStore()

    expect(() =>
      commitSelectionAt(centerClick(), {
        domElement: stubCanvas(),
        camera: topDownCamera(),
        raycaster: new Raycaster(),
        pick: pickIn(root),
        selection: createSelectionStore(),
        surfaceSelection,
      }),
    ).not.toThrow()

    expect(surfaceSelection.getActiveSurface()).toEqual(ROOM_FLOOR)
  })

  it('still selects the surface without throwing when perceivedColor is explicitly null', () => {
    const root = sceneOnce(graph).root
    root.updateMatrixWorld(true)
    const surfaceSelection = createSurfaceSelectionStore()

    expect(() =>
      commitSelectionAt(centerClick(), {
        domElement: stubCanvas(),
        camera: topDownCamera(),
        raycaster: new Raycaster(),
        pick: pickIn(root),
        selection: createSelectionStore(),
        surfaceSelection,
        perceivedColor: null,
      }),
    ).not.toThrow()

    expect(surfaceSelection.getActiveSurface()).toEqual(ROOM_FLOOR)
  })
})
