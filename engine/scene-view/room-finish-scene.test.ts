import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  assignSurfaceTreatment,
  colorFromHex,
  deriveSceneGraph,
  roomSurfaceRef,
  solidTreatment,
  type Project,
  type RoomSceneNode,
} from '../../core'
import {
  LEFT_POINT,
  RIGHT_POINT,
  leftRoomSession,
  roomNodeAt,
  twoRoomProject,
} from '../../core/commands/testing/room-finish-fixtures'
import {
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  dispatcherFor,
} from '../../core/commands/testing/room-record-fixtures'
import { floorWithWalls, projectOf, rectangleWalls } from '../../core/scene/room-cut-test-support'
import { pickScene } from '../scene/pick-scene'
import { meshesDrawing } from '../scene/room-cut-test-support'
import { worldAt } from '../scene/wall-winding-test-support'
import { findByEntityId, sceneOnce } from '../testing'

const UPPER_ELEVATION_MM = 3000
const CEILING_MM = 2438
const EYE_MM = 1000
const PLANE_REACH_MM = 1
const UP = 1
const DOWN = -1

const SURFACES = [
  { surface: 'floor', role: 'top', story: '#aa2211', own: '#1133cc', other: '#227744' },
  { surface: 'ceiling', role: 'base', story: '#ddaa22', own: '#663399', other: '#118888' },
] as const

const solid = (hex: string) => solidTreatment(colorFromHex(hex), 'matte')

/** The two room project with the upper floor raised, so its slab base lies in the ceiling below. */
function twoStories(): Project {
  const project = twoRoomProject()
  const floors = project.floors.map((floor) =>
    floor.id === UPPER_FLOOR_ID ? { ...floor, elevation: UPPER_ELEVATION_MM } : floor,
  )
  return { ...project, floors }
}

/** A finish on the ground story, and another on its left room. */
function leftRoomFinished({ surface, story, own }: (typeof SURFACES)[number]): Project {
  const { project, dispatcher, finish } = leftRoomSession(twoStories())
  const ofStory = { kind: surface, floorId: GROUND_FLOOR_ID }
  dispatcher.dispatch(assignSurfaceTreatment(ofStory, solid(story)))
  finish(solid(own), `room-${surface}`)
  return project
}

function drawn(project: Project, paint: Project['paint'] = project.paint): THREE.Object3D {
  const { root } = sceneOnce(deriveSceneGraph(project), { paint })
  root.updateMatrixWorld(true)
  return root
}

function meshesOfRoom(root: THREE.Object3D, room: RoomSceneNode, role: string): THREE.Mesh[] {
  const group = findByEntityId(root, room.id)
  if (group === null) throw new Error(`the scene has no ${room.id}`)
  return meshesDrawing(group, role)
}

/** The colors in which the meshes of the room draw the role. */
function colorsOf(root: THREE.Object3D, room: RoomSceneNode, role: string): Set<string> {
  const materials = meshesOfRoom(root, room, role).flatMap((mesh) => [mesh.material].flat())
  return new Set(
    materials
      .filter((material) => material.name === role)
      .map((material) => `#${(material as THREE.MeshStandardMaterial).color.getHexString()}`),
  )
}

describe.each(SURFACES)('the $surface of a room with a finish of its own', (finishes) => {
  const { role, story, own } = finishes

  it('has its color, beside and under rooms that do not', () => {
    const project = leftRoomFinished(finishes)
    const left = roomNodeAt(project, LEFT_POINT)
    const right = roomNodeAt(project, RIGHT_POINT)
    const upper = roomNodeAt(project, LEFT_POINT, UPPER_FLOOR_ID)

    const root = drawn(project)

    expect(left.recordId).toBeDefined()
    expect(colorsOf(root, right, role)).toEqual(new Set([story]))
    expect(colorsOf(root, upper, role)).toEqual(colorsOf(drawn(project, {}), upper, role))
    expect(colorsOf(root, left, role)).toEqual(new Set([own]))
  })
})

const rayFromInside = (direction: number) =>
  new THREE.Raycaster(worldAt(LEFT_POINT, EYE_MM), new THREE.Vector3(0, direction, 0))

/** The role of everything the ray meets in the ceiling plane of the ground story. */
function rolesInTheCeilingPlane(ray: THREE.Raycaster, root: THREE.Object3D): string[] {
  return ray
    .intersectObject(root, true)
    .filter((hit) => Math.abs(hit.point.y - CEILING_MM) < PLANE_REACH_MM)
    .map((hit) => {
      const { material } = hit.object as THREE.Mesh
      return (Array.isArray(material) ? material[hit.face!.materialIndex]! : material).name
    })
}

describe('a pick inside a room', () => {
  const project = twoStories()
  const room = roomNodeAt(project, LEFT_POINT)

  it('straight down gives the room and its floor', () => {
    const picked = pickScene(rayFromInside(DOWN), drawn(project))

    expect(picked).toEqual({
      element: room.element,
      surface: roomSurfaceRef('room-floor', room),
    })
  })

  it('straight up gives the room and its ceiling, with the slab above in that plane', () => {
    const root = drawn(project)

    const picked = pickScene(rayFromInside(UP), root)

    expect(rolesInTheCeilingPlane(rayFromInside(UP), root)).toContain('slabBase')
    expect(picked).toEqual({
      element: room.element,
      surface: roomSurfaceRef('room-ceiling', room),
    })
  })
})

/** A loop of walls inside a larger loop: a room with a hole, and a room in the hole. */
function roomInARoom(): Project {
  const walls = [
    ...rectangleWalls('outer', { x: 0, y: 0 }, { width: 6000, depth: 6000 }),
    ...rectangleWalls('inner', { x: 2000, y: 2000 }, { width: 2000, depth: 2000 }),
  ]
  return projectOf([floorWithWalls(GROUND_FLOOR_ID, 0, walls)])
}

function ringAndInner(project: Project): { ring: RoomSceneNode; inner: RoomSceneNode } {
  const { rooms } = deriveSceneGraph(project)
  const ring = rooms.find((room) => (room.holes ?? []).length > 0)
  const inner = rooms.find((room) => room !== ring)
  if (ring === undefined || inner === undefined) throw new Error('expected a room in a room')
  return { ring, inner }
}

describe.each(SURFACES)('the $surface of a room inside a room', ({ surface, role, own, other }) => {
  it('and of the room around it each carry their own surface and color', () => {
    const project = roomInARoom()
    const dispatcher = dispatcherFor(project)
    for (const [which, hex] of [
      ['ring', own],
      ['inner', other],
    ] as const) {
      const ref = roomSurfaceRef(`room-${surface}`, ringAndInner(project)[which])
      dispatcher.dispatch(assignSurfaceTreatment(ref, solid(hex)))
    }
    const { ring, inner } = ringAndInner(project)
    const root = drawn(project)

    for (const [room, hex] of [
      [ring, own],
      [inner, other],
    ] as const) {
      const meshes = meshesOfRoom(root, room, role)

      expect(room.recordId).toBeDefined()
      expect(meshes.map((mesh) => mesh.userData.surface)).toEqual(
        meshes.map(() => roomSurfaceRef(`room-${surface}`, room)),
      )
      expect(colorsOf(root, room, role)).toEqual(new Set([hex]))
    }
  })
})
