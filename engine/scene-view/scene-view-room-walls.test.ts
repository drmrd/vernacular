import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  colorFromHex,
  createSceneGraphDeriver,
  drawnIndoorFaces,
  removeElements,
  roomSurfaceKey,
  roomTarget,
  setRoomName,
  solidTreatment,
  surfaceKey,
  tiledImageTreatment,
  type Point,
  type Project,
  type SceneGraph,
  type SurfaceRef,
} from '../../core'
import { projectDispatcher } from '../../core/commands/testing/sample-results'
import type { SurfaceImages } from '../materials/surface-image'
import {
  EAST_POINT,
  WEST_POINT,
  finish,
  finishRoomWalls,
  partitionedHouse,
} from '../scene/indoor-wall-faces-test-support'
import { drawnAt, lookOf } from '../scene/room-band-wall-face-test-support'
import type { Sight } from '../scene/room-slab-band-test-support'
import { builtObjects, floorGroupOf, inputOf, viewWith } from './scene-view-test-support'

const EYE_MM = 1300
const WEST_COLOR = '#aa3322'
const EAST_COLOR = '#22aa55'
const NEW_COLOR = '#3344bb'
const STORY_COLOR = '#c8b060'
const STORY_WALLS: SurfaceRef = { kind: 'story-walls', floorId: 'ground' }

const painted = (hex: string) => solidTreatment(colorFromHex(hex), 'matte')

const sight = (from: Point, to: Point): Sight => ({ from, to })

// The house is 8000 by 6000 mm, with a partition at x 4000.
const WEST_ROOM = [
  sight({ x: 1000, y: 2000 }, { x: 1000, y: 0 }),
  sight({ x: 1000, y: 4000 }, { x: 1000, y: 6000 }),
  sight({ x: 2000, y: 3000 }, { x: 4000, y: 3000 }),
]
const EAST_ROOM = [
  sight({ x: 6000, y: 2000 }, { x: 6000, y: 0 }),
  sight({ x: 6000, y: 4000 }, { x: 6000, y: 6000 }),
  sight({ x: 6000, y: 3000 }, { x: 4000, y: 3000 }),
]
const OUTSIDE = sight({ x: 1000, y: -2000 }, { x: 1000, y: 0 })

/** A project on screen, drawn again after each command from the graphs of one deriver. */
function onScreen(project: Project) {
  const derive = createSceneGraphDeriver()
  const view = viewWith()
  const show = (images?: SurfaceImages): SceneGraph => {
    const graph = derive(project)
    view.update(inputOf(graph, { paint: project.paint, ...(images !== undefined && { images }) }))
    view.root.updateMatrixWorld(true)
    return graph
  }
  const materialAt = (look: Sight) => drawnAt(view.root, look, EYE_MM).material
  const colorsAt = (looks: readonly Sight[]) => looks.map((look) => lookOf(materialAt(look)).color)
  return { view, show, materialAt, colorsAt, dispatcher: projectDispatcher(project) }
}

const thrice = (color: string) => [color, color, color]

describe('the finish of the walls of a room in the 3D view', () => {
  it('recolors the walls of that room and no other when it changes', () => {
    const project = partitionedHouse()
    finishRoomWalls(project, WEST_POINT, painted(WEST_COLOR))
    finishRoomWalls(project, EAST_POINT, painted(EAST_COLOR))
    const { show, colorsAt } = onScreen(project)
    show()
    const outside = colorsAt([OUTSIDE])
    expect(colorsAt(WEST_ROOM)).toEqual(thrice(WEST_COLOR))
    expect(colorsAt(EAST_ROOM)).toEqual(thrice(EAST_COLOR))

    finishRoomWalls(project, WEST_POINT, painted(NEW_COLOR))
    show()

    expect(colorsAt(WEST_ROOM)).toEqual(thrice(NEW_COLOR))
    expect(colorsAt(EAST_ROOM)).toEqual(thrice(EAST_COLOR))
    expect(colorsAt([OUTSIDE])).toEqual(outside)
  })

  it('draws the finish of the merged room on both parts of a wall once the partition goes', () => {
    const project = partitionedHouse()
    const west = finishRoomWalls(project, WEST_POINT, painted(WEST_COLOR))
    finish(project, STORY_WALLS, painted(STORY_COLOR))
    const colorOfKey: Record<string, string> = {
      [surfaceKey(west)]: WEST_COLOR,
      [surfaceKey(STORY_WALLS)]: STORY_COLOR,
    }
    const { show, colorsAt, dispatcher } = onScreen(project)
    const southParts = [WEST_ROOM[0]!, EAST_ROOM[0]!]
    show()
    expect(colorsAt(southParts)).toEqual([WEST_COLOR, STORY_COLOR])

    dispatcher.dispatch(removeElements([{ kind: 'wall', id: 'partition' }]))
    const merged = show()

    const faces = drawnIndoorFaces(merged.planGeometry![0]!, project.paint)
    const south = faces.filter((face) => face.wallId === 'south')
    expect(south, 'one face along the whole wall').toHaveLength(1)
    const color = colorOfKey[surfaceKey(south[0]!.surface)]!
    expect(colorsAt(southParts)).toEqual([color, color])
  })
})

describe('the first name of a room with no record', () => {
  it('keeps the wall group and its meshes, which draw the finish of the story', () => {
    const project = partitionedHouse()
    finish(project, STORY_WALLS, painted(STORY_COLOR))
    const { view, show, colorsAt, dispatcher } = onScreen(project)
    const graph = show()
    const wallMeshes = () =>
      builtObjects(floorGroupOf(view.root, 'ground')).filter(
        (object) => object.userData.element.kind === 'wall',
      )
    const before = wallMeshes()
    const group = before[0]!.parent
    expect(colorsAt(WEST_ROOM)).toEqual(thrice(STORY_COLOR))

    dispatcher.dispatch(setRoomName(roomTarget(graph.planGeometry![0]!.rooms[0]!), 'Parlor'))
    const renamed = show()

    expect(renamed.planGeometry![0]!.rooms.some((room) => room.recordId !== undefined)).toBe(true)
    const after = wallMeshes()
    expect(after).toHaveLength(before.length)
    after.forEach((mesh, index) => {
      expect(mesh).toBe(before[index])
      expect(mesh.parent).toBe(group)
    })
    expect(colorsAt(WEST_ROOM)).toEqual(thrice(STORY_COLOR))
  })
})

describe('an image finish on the walls of a room', () => {
  it('draws on the walls of that room alone once its image is ready', () => {
    const project = partitionedHouse()
    const image = tiledImageTreatment(
      { scope: 'project', contentHash: 'room-image' },
      { tint: colorFromHex(WEST_COLOR) },
    )
    const west = finishRoomWalls(project, WEST_POINT, image)
    const texture = new THREE.Texture()
    const { show, materialAt } = onScreen(project)
    show()

    show({
      [roomSurfaceKey('room-walls', west.roomRecordId!)]: {
        appearance: { texture, tileSize: { width: 600, height: 300 } },
        rotationDeg: 0,
      },
    })

    const drawsImage = (look: Sight) => materialAt(look).map?.source === texture.source
    expect(WEST_ROOM.map(drawsImage)).toEqual([true, true, true])
    expect(EAST_ROOM.map(drawsImage)).toEqual([false, false, false])
  })
})
