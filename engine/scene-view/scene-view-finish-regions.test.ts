import type * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  colorFromHex,
  createSceneGraphDeriver,
  finishRegionRef,
  solidTreatment,
  type FinishRegion,
  type Project,
} from '../../core'
import { houseFloor, houseProject } from '../../core/bay/bay-house-test-support'
import { boxRoof } from '../../core/commands/testing/box-roof'
import { fromBottom, fromTop, bandPart } from '../../core/scene/finish-region-covers-test-support'
import { finish } from '../scene/indoor-wall-faces-test-support'
import { pickScene } from '../scene/pick-scene'
import {
  PARTITION_OF_RIGHT_ROOM,
  SOUTH_OF_RIGHT_ROOM,
  addStoryRegion,
  faceTriangles,
  type FaceWindow,
} from '../scene/region-wall-sections-test-support'
import { drawnAt, lookOf } from '../scene/room-band-wall-face-test-support'
import { level, type Sight } from '../scene/room-slab-band-test-support'
import { BUILTIN_ELEMENT_BUILDERS } from './builtin-builders'
import type { ElementBuilder } from './element-builder'
import { createElementBuilderRegistry } from './element-builder-registry'
import {
  BAND_HEX,
  BAND_PAINT,
  WALL_HEX,
  WALL_PAINT,
  addRoomRegion,
  twoStoryPartitionedHouse,
} from './finish-regions-test-support'
import { createSceneView, type SceneView } from './scene-view'
import { builtObjects, floorGroupOf, inputOf } from './scene-view-test-support'

// The south wall, seen from inside each room of the ground story.
const WEST_SOUTH: Sight = { from: { x: 1000, y: 2000 }, to: { x: 1000, y: 0 } }
const EAST_SOUTH: Sight = { from: { x: 6000, y: 2000 }, to: { x: 6000, y: 0 } }
const HEIGHTS_MM = [450, 950, 1050]
const OVER_HEX = '#338844'

const EAST_ROOM_FACES: FaceWindow[] = [
  SOUTH_OF_RIGHT_ROOM,
  PARTITION_OF_RIGHT_ROOM,
  { axis: 'x', at: 7925, from: 75, to: 5925 },
  { axis: 'y', at: 5925, from: 4075, to: 7925 },
]

/** The built-in builders, with each run of the wall builder recorded. */
function recordedView() {
  const wallRuns: { floor: string; materials: unknown }[] = []
  const recorded = BUILTIN_ELEMENT_BUILDERS.builders.map((builder): ElementBuilder => {
    if (builder.kind !== 'wall') return builder
    return {
      ...builder,
      reconcile: (nodes, context, previous) => {
        wallRuns.push({ floor: context.floor.id, materials: context.materials })
        return builder.reconcile(nodes, context, previous)
      },
    }
  })
  const view = createSceneView({ builders: createElementBuilderRegistry(recorded) })
  return { view, wallRuns }
}

/** A project on screen, its graph and paint read again only when `derive` is called. */
function onScreen(project: Project) {
  const deriver = createSceneGraphDeriver()
  const { view, wallRuns } = recordedView()
  let shown = { graph: deriver(project), paint: project.paint }
  const show = (finishRegions?: Project['finishRegions']) => {
    view.update(inputOf(shown.graph, { paint: shown.paint, finishRegions }))
    view.root.updateMatrixWorld(true)
  }
  const derive = () => {
    shown = { graph: deriver(project), paint: project.paint }
  }
  const colorsAt = (heights: readonly number[], sight: Sight = WEST_SOUTH) =>
    heights.map((height) => lookOf(drawnAt(view.root, sight, height).material).color)
  return { view, wallRuns, show, derive, colorsAt }
}

function wainscotOnScreen() {
  const project = twoStoryPartitionedHouse()
  const region = addRoomRegion(project, 'wainscot')
  return { ...onScreen(project), region }
}

const raisedTo = (region: FinishRegion, mm: number): FinishRegion[] => [
  { ...region, parts: [bandPart({ top: fromBottom(mm) })] },
]

/** The objects of one kind on a story. */
function objectsOf(view: SceneView, floorId: string, kind: string): THREE.Object3D[] {
  const objects = builtObjects(floorGroupOf(view.root, floorId)).filter(
    (object) => object.userData.element.kind === kind,
  )
  expect(objects.length, `${kind} on ${floorId}`).toBeGreaterThan(0)
  return objects
}

const wallGroupOf = (view: SceneView, floorId: string) =>
  objectsOf(view, floorId, 'wall')[0]!.parent

describe('a finish region that changes in the 3D view', () => {
  it('moves the edge of its band when the paint is the same object', () => {
    const { region, show, colorsAt } = wainscotOnScreen()
    show([region])
    expect(colorsAt(HEIGHTS_MM)).toEqual([BAND_HEX, WALL_HEX, WALL_HEX])

    show(raisedTo(region, 1000))

    expect(colorsAt(HEIGHTS_MM)).toEqual([BAND_HEX, BAND_HEX, WALL_HEX])
  })

  it('draws the later of two overlapping regions when only their order changes', () => {
    const project = twoStoryPartitionedHouse()
    const under = addRoomRegion(project, 'under')
    const treatment = solidTreatment(colorFromHex(OVER_HEX), 'matte')
    const over = addRoomRegion(project, 'over', { treatment })
    const { show, colorsAt } = onScreen(project)
    show([under, over])
    expect(colorsAt([450])).toEqual([OVER_HEX])

    show([over, under])

    expect(colorsAt([450])).toEqual([BAND_HEX])
  })

  it('measures a band from the top of the walls of its story', () => {
    const { region, show, colorsAt } = wainscotOnScreen()
    show([region])
    const frieze = bandPart({ bottom: fromTop(300), top: fromTop(0) })

    show([{ ...region, parts: [frieze] }])

    expect(colorsAt([450, 2350, 2450])).toEqual([WALL_HEX, WALL_HEX, BAND_HEX])
  })

  it('builds the walls of its story again, with the same materials, and nothing else', () => {
    const { view, wallRuns, region, show } = wainscotOnScreen()
    show([region])
    const others = () => [
      wallGroupOf(view, 'upper'),
      ...['ground', 'upper'].flatMap((floorId) => [
        ...objectsOf(view, floorId, 'room'),
        ...objectsOf(view, floorId, 'furniture'),
      ]),
    ]
    const before = { walls: wallGroupOf(view, 'ground'), others: others() }
    const materials = wallRuns.find(({ floor }) => floor === 'floor:ground')!.materials
    wallRuns.length = 0

    show(raisedTo(region, 1000))

    expect(wallGroupOf(view, 'ground')).not.toBe(before.walls)
    others().forEach((object, index) => expect(object).toBe(before.others[index]))
    expect(wallRuns.map(({ floor }) => floor)).toEqual(['floor:ground'])
    expect(wallRuns[0]!.materials).toBe(materials)
  })

  it.each<[string, (region: FinishRegion) => FinishRegion[]]>([
    ['equal regions', (region) => [structuredClone(region)]],
    ['a new name', (region) => [{ ...region, name: 'Dado' }]],
  ])('keeps the wall group for a new list with %s', (_what, listOf) => {
    const { view, region, show, colorsAt } = wainscotOnScreen()
    show([region])
    expect(colorsAt([450])).toEqual([BAND_HEX])
    const meshes = objectsOf(view, 'ground', 'wall')
    const group = wallGroupOf(view, 'ground')

    show(listOf(region))

    expect(wallGroupOf(view, 'ground')).toBe(group)
    objectsOf(view, 'ground', 'wall').forEach((mesh, index) => expect(mesh).toBe(meshes[index]))
  })

  it('leaves the band out of an update that names no regions', () => {
    const { region, show, colorsAt } = wainscotOnScreen()
    show([region])
    expect(colorsAt([450])).toEqual([BAND_HEX])

    show()

    expect(colorsAt([450])).toEqual([WALL_HEX])
  })
})

// The south wall from outdoors, and a height in the edge of the floor structure under the upper story.
const OUTSIDE_SOUTH: Sight = { from: { x: 1000, y: -2000 }, to: { x: 1000, y: 0 } }
const ACROSS_THE_JOINT_MM = [2850, 3100]

/** The clad upper story with a base region of 900 mm on its outside. */
function upperBaseOnScreen() {
  const project = twoStoryPartitionedHouse()
  finish(project, { kind: 'story-exterior', floorId: 'upper' }, WALL_PAINT)
  addStoryRegion(project, { floorId: 'upper', treatment: BAND_PAINT })
  return { ...onScreen(project), region: project.finishRegions![0]! }
}

describe('an exterior finish region that changes in the 3D view', () => {
  it('moves the edge between stories with the face above when the paint is the same object', () => {
    const { region, show, colorsAt } = upperBaseOnScreen()
    const drawn = () => colorsAt(ACROSS_THE_JOINT_MM, OUTSIDE_SOUTH)
    show([region])
    expect(drawn()).toEqual([BAND_HEX, BAND_HEX])

    show([{ ...region, parts: [bandPart({ bottom: fromBottom(300) })] }])
    expect(drawn()).toEqual([WALL_HEX, WALL_HEX])

    show([region])
    expect(drawn()).toEqual([BAND_HEX, BAND_HEX])
  })

  it('leaves a gable as it was under a band from the top of the walls', () => {
    const roof = boxRoof('roof', { widthMm: 8000, depthMm: 6000, pitch: 0.5 })
    const outline = roof.outline.map((edge) =>
      edge.id === 'roof-west' ? { ...edge, kind: 'gable' as const } : edge,
    )
    const roofs = [{ ...roof, outline, plateHeight: 2700 }]
    const project = houseProject(houseFloor([], { roofs }))
    finish(project, { kind: 'story-exterior', floorId: 'ground' }, WALL_PAINT)
    const part = bandPart({ bottom: fromTop(450), top: fromTop(0) })
    addStoryRegion(project, { part, treatment: BAND_PAINT })
    const { show, colorsAt } = onScreen(project)

    show(project.finishRegions)

    const west: Sight = { from: { x: -2000, y: 3000 }, to: { x: 0, y: 3000 } }
    expect(colorsAt([2500, 3000], west)).toEqual([BAND_HEX, WALL_HEX])
  })
})

/** What the faces toward the right room draw and pick. */
function eastRoomOf(view: SceneView) {
  const ground = floorGroupOf(view.root, 'ground') as THREE.Group
  return {
    triangles: EAST_ROOM_FACES.map((face) =>
      faceTriangles(ground, face)
        .map((triangle) => JSON.stringify(triangle.corners))
        .sort(),
    ),
    picks: HEIGHTS_MM.map((height) => pickScene(level(EAST_SOUTH, height), view.root).surface),
    colors: HEIGHTS_MM.map(
      (height) => lookOf(drawnAt(view.root, EAST_SOUTH, height).material).color,
    ),
  }
}

describe('the first finish region of a room in the 3D view', () => {
  it('draws toward that room and leaves the faces toward the other room as they were', () => {
    const project = twoStoryPartitionedHouse()
    delete project.roomRecords
    delete project.paint
    const { view, show, derive, colorsAt } = onScreen(project)
    show(project.finishRegions)
    const east = eastRoomOf(view)
    const bare = colorsAt([450])[0]!

    const region = addRoomRegion(project, 'wainscot')
    derive()
    show(project.finishRegions)

    expect(project.roomRecords).toHaveLength(1)
    expect(colorsAt(HEIGHTS_MM)).toEqual([BAND_HEX, bare, bare])
    expect(pickScene(level(WEST_SOUTH, 450), view.root).surface).toEqual(finishRegionRef(region))
    expect(eastRoomOf(view)).toEqual(east)
  })
})
