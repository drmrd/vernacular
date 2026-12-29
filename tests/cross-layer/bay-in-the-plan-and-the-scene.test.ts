import { describe, expect, it } from 'vitest'
import {
  BUILTIN_ELEMENT_KINDS,
  buildClipboardSnapshot,
  deriveSceneGraph,
  elementLabels,
  type Point,
  type SceneGraph,
} from '../../core'
import {
  SAMPLE_BAY_INNER_CORNERS,
  SAMPLE_BAY_OUTER_CORNERS,
  houseFloor,
  houseProject,
  southBay,
} from '../../core/bay/bay-house-test-support'
import { drawPlan } from '../../editor/plan/draw-plan'
import { recordingContext } from '../../editor/plan/draw-plan-test-fixtures'
import { elementsCrossingRect } from '../../editor/plan/marquee'
import { planHitTest } from '../../editor/plan/plan-hit-test'
import { screenToWorld } from '../../editor/plan/viewport'
import { BUILTIN_ELEMENT_BUILDERS, createSceneView, pickScene } from '../../engine'
import {
  Mesh,
  Raycaster,
  collectEntityIds,
  expectSameScene,
  readPositions,
  sceneOnce,
} from '../../engine/testing'

const BAY = { kind: 'bay', id: 'bay-1' }
const FACETS = [0, 1, 2].map((index) => `wall:bay:bay-1:facet:${index}`)
const WINDOWS = [0, 1, 2].map((index) => `opening:bay:bay-1:window:${index}`)
const VIEWPORT = { scale: 1, offset: { x: 1000, y: 7000 } }
const HIT_TOLERANCE_MM = 50
const NEAR_MM = 0.01
const EYE_HEIGHT_MM = 1300

const houseGraph = (position = 4000) =>
  deriveSceneGraph(houseProject(houseFloor([southBay({ position })])))

const isNear = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) < NEAR_MM

/** The corners of the solid wall parts that the plan paints, in plan millimeters. */
function planCorners(graph: SceneGraph): Point[] {
  const recorder = recordingContext()
  drawPlan(recorder.ctx, {
    walls: graph.walls,
    viewport: VIEWPORT,
    width: 10000,
    height: 8000,
    selectedIds: new Set(),
  })
  return recorder.paintedPaths
    .filter(({ paint }) => paint === 'fill')
    .flatMap(({ rings }) => rings.flat())
    .map(([x, y]) => screenToWorld({ x, y }, VIEWPORT))
}

/** The corners of the wall meshes on the floor, in plan millimeters: plan y is world -z. */
function sceneCorners(graph: SceneGraph): Point[] {
  const corners: Point[] = []
  sceneOnce(graph).root.traverse((object) => {
    if (!(object instanceof Mesh) || !String(object.userData.entityId).startsWith('wall:')) return
    for (const { x, y, z } of readPositions(object.geometry)) {
      if (y === 0) corners.push({ x, y: -z })
    }
  })
  return corners
}

function selectablesOf(graph: SceneGraph) {
  return { graph, kinds: BUILTIN_ELEMENT_KINDS, hiddenNodeIds: new Set<string>() }
}

describe('the sample bay in the plan and in the 3D view', () => {
  it('has the same mitered joints in both', () => {
    const graph = houseGraph()
    const inPlan = planCorners(graph)
    const inScene = sceneCorners(graph)

    for (const corner of [...SAMPLE_BAY_INNER_CORNERS, ...SAMPLE_BAY_OUTER_CORNERS]) {
      const at = `${Math.round(corner.x)}, ${corner.y}`
      expect(
        inPlan.some((point) => isNear(point, corner)),
        `plan at ${at}`,
      ).toBe(true)
      expect(
        inScene.some((point) => isNear(point, corner)),
        `scene at ${at}`,
      ).toBe(true)
    }
  })

  it('has all its facets and all its windows in the 3D view', () => {
    const ids = collectEntityIds(sceneOnce(houseGraph()).root)

    expect(ids).toEqual(expect.arrayContaining([...FACETS, ...WINDOWS]))
  })

  it('is the same after a slide along its wall as in a view that draws it for the first time', () => {
    const edited = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    for (const graph of [houseGraph(), houseGraph(3000)]) {
      edited.update({ graph, edgeOverlay: false, showRoof: true })
      edited.frameDrawn()
    }
    const fresh = sceneOnce(houseGraph(3000))

    expect(collectEntityIds(edited.root)).toEqual(expect.arrayContaining(FACETS))
    expectSameScene(edited.root, fresh.root)
  })
})

describe('selecting the sample bay', () => {
  it.each([
    ['a side facet', { x: 3000, y: -200 }],
    ['the front facet', { x: 3500, y: -600 }],
    ['the window in the front', { x: 4000, y: -600 }],
  ])('takes the bay from a click on %s in the plan', (_, point) => {
    expect(planHitTest(selectablesOf(houseGraph()), point, HIT_TOLERANCE_MM)).toEqual(BAY)
  })

  it('takes the bay once from a marquee across two facets and their windows', () => {
    const rect = { min: { x: 3200, y: -700 }, max: { x: 4800, y: -300 } }

    const selected = elementsCrossingRect(selectablesOf(houseGraph()), rect)

    expect(selected.filter(({ kind }) => kind !== 'room')).toEqual([BAY])
  })

  it('takes the bay, and the face of the facet, from a click in the 3D view', () => {
    const { root } = sceneOnce(houseGraph())
    root.updateMatrixWorld(true)
    const southward = new Raycaster()
    southward.ray.origin.set(3500, EYE_HEIGHT_MM, -1000)
    southward.ray.direction.set(0, 0, 1)

    expect(pickScene(southward, root)).toMatchObject({
      element: BAY,
      surface: { kind: 'wall-face', wallId: 'bay:bay-1:facet:1', side: 'left' },
    })
  })

  it('leaves the clipboard empty, because the facets are not walls of the floor', () => {
    const floor = houseFloor([southBay()])
    const graph = deriveSceneGraph(houseProject(floor))

    expect(graph.walls.map(({ id }) => id)).toEqual(expect.arrayContaining(FACETS))
    expect(buildClipboardSnapshot(floor, ['bay:bay-1', ...FACETS, ...WINDOWS])).toEqual({
      walls: [],
      openings: [],
      dimensions: [],
    })
  })
})

describe('the names of the parts of the sample bay', () => {
  it('are in no list, so a bay is never read out as a wall or a window', () => {
    const graph = houseGraph()

    expect(graph.openings.map(({ id }) => id)).toEqual(WINDOWS)
    expect([...elementLabels(graph, BUILTIN_ELEMENT_KINDS).values()]).toEqual([
      'Wall 1',
      'Wall 2',
      'Wall 3',
      'Wall 4',
      'Room 1',
      'Bay window 1',
    ])
  })
})
