import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  assignSurfaceTreatment,
  colorFromHex,
  deriveSceneGraph,
  roomSurfaceKey,
  roomSurfaceRef,
  tiledImageTreatment,
  type Point,
  type Project,
  type RoomSurfaceKind,
} from '../../core'
import {
  LEFT_POINT,
  RIGHT_POINT,
  roomNodeAt,
  twoRoomProject,
} from '../../core/commands/testing/room-finish-fixtures'
import {
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  dispatcherFor,
} from '../../core/commands/testing/room-record-fixtures'
import type { SurfaceImage, SurfaceImages } from '../materials/surface-image'
import { findByEntityId, sceneOnce } from '../testing'
import { drawsTexture } from './scene-view-test-support'

const UPPER_ELEVATION_MM = 3000
const TILE_SIZE = { width: 600, height: 300 }
const MIGRATED_RECORD_ID = 'a|b:c'

const SURFACE_KINDS: RoomSurfaceKind[] = ['room-floor', 'room-ceiling']

const TILED = tiledImageTreatment(
  { scope: 'project', contentHash: 'room-image' },
  { tint: colorFromHex('#aa2211') },
)

const readyImage = (): SurfaceImage => ({
  appearance: { texture: new THREE.Texture(), tileSize: TILE_SIZE },
  rotationDeg: 0,
})

/** The two room project with the upper floor raised clear of the ground story. */
function twoStories(): Project {
  const project = twoRoomProject()
  const floors = project.floors.map((floor) =>
    floor.id === UPPER_FLOOR_ID ? { ...floor, elevation: UPPER_ELEVATION_MM } : floor,
  )
  return { ...project, floors }
}

interface OwnImage {
  kind: RoomSurfaceKind
  floorId?: string
  /** The id the room's record gets, when the test needs one in particular. */
  recordId?: string
}

/** Gives the left room of a floor a tiled image of its own, and returns that image ready to draw. */
function finishWithImage(project: Project, own: OwnImage): SurfaceImages {
  const { kind, floorId = GROUND_FLOOR_ID, recordId } = own
  const room = roomNodeAt(project, LEFT_POINT, floorId)
  const ref = roomSurfaceRef(kind, recordId === undefined ? room : { ...room, recordId })
  dispatcherFor(project).dispatch(assignSurfaceTreatment(ref, TILED))
  const made = roomNodeAt(project, LEFT_POINT, floorId).recordId!
  return { [roomSurfaceKey(kind, made)]: readyImage() }
}

const textureOf = (images: SurfaceImages) => Object.values(images)[0]!.appearance.texture

function roomGroup(
  root: THREE.Object3D,
  project: Project,
  { point = LEFT_POINT, floorId = GROUND_FLOOR_ID } = {},
): THREE.Object3D {
  const room = roomNodeAt(project, point, floorId)
  const group = findByEntityId(root, room.id)
  if (group === null) throw new Error(`the scene has no ${room.id}`)
  return group
}

/** Whether the left and right rooms of the ground floor draw the texture of the images. */
function groundRoomsDrawing(project: Project, images: SurfaceImages) {
  const { root } = sceneOnce(deriveSceneGraph(project), { paint: project.paint, images })
  const draws = (point: Point) =>
    drawsTexture(roomGroup(root, project, { point }), textureOf(images))
  return { left: draws(LEFT_POINT), right: draws(RIGHT_POINT) }
}

describe('an image finish of one room', () => {
  it.each(SURFACE_KINDS)('on its %s is drawn in that room alone', (kind) => {
    const project = twoRoomProject()

    const images = finishWithImage(project, { kind })

    expect(groundRoomsDrawing(project, images)).toEqual({ left: true, right: false })
  })

  it('is drawn when the record id holds the separators of a surface key', () => {
    const project = twoRoomProject()

    const images = finishWithImage(project, { kind: 'room-floor', recordId: MIGRATED_RECORD_ID })

    expect(Object.keys(images)).toEqual([roomSurfaceKey('room-floor', MIGRATED_RECORD_ID)])
    expect(groundRoomsDrawing(project, images)).toEqual({ left: true, right: false })
  })
})

/**
 * Two stories whose left rooms each have an image finish, drawn before either image is ready.
 * `upperImages` is the image of the upper room, and `give` hands the view another set of images.
 */
function drawnBeforeImages() {
  const project = twoStories()
  finishWithImage(project, { kind: 'room-floor' })
  const upperImages = finishWithImage(project, { kind: 'room-floor', floorId: UPPER_FLOOR_ID })
  const graph = deriveSceneGraph(project)
  const { view } = sceneOnce(graph, { paint: project.paint })
  const rooms = () => ({
    ground: roomGroup(view.root, project),
    upper: roomGroup(view.root, project, { floorId: UPPER_FLOOR_ID }),
  })
  const give = (images: SurfaceImages) => {
    view.update({ graph, paint: project.paint, images, edgeOverlay: false, showRoof: true })
    return { root: view.root, ...rooms() }
  }
  return { before: rooms(), upperImages, give }
}

describe('the floors of a scene as the images of rooms turn ready', () => {
  it('rebuilds only the floor of the room whose image turns ready', () => {
    const { before, upperImages, give } = drawnBeforeImages()

    const after = give(upperImages)

    expect(after.ground).toBe(before.ground)
    expect(after.upper).not.toBe(before.upper)
    expect(drawsTexture(after.upper, textureOf(upperImages))).toBe(true)
  })

  it('draws an image of no room nowhere and rebuilds no floor for it', () => {
    const { before, give } = drawnBeforeImages()
    const stray = { [roomSurfaceKey('room-floor', 'gone')]: readyImage() }

    const after = give(stray)

    expect(after.ground).toBe(before.ground)
    expect(after.upper).toBe(before.upper)
    expect(drawsTexture(after.root, textureOf(stray))).toBe(false)
  })
})
