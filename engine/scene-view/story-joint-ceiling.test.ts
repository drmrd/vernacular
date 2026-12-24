import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  colorFromHex,
  deriveSceneGraph,
  roomSurfaceRef,
  solidTreatment,
  surfaceKey,
  type Floor,
  type Point,
  type Project,
} from '../../core'
import { samplePorch } from '../../core/porch/porch-samples-test-support'
import {
  WIDE_ROOM,
  floorWithWalls,
  projectOf,
  rectangleWalls,
  roomAt,
} from '../../core/scene/room-cut-test-support'
import { pickScene } from '../scene/pick-scene'
import { samplePorchNode } from '../scene/porch-node-test-support'
import { sceneOnce } from '../testing'

// Two stories with 2438 mm ceilings, 3000 mm apart: the slab of the story above reaches down to the
// plane of the ceiling below.
const CEILING_MM = 2438
const STORY_MM = 3000
const EYE_MM = 1000
const PLANE_REACH_MM = 1
const POINTS_PER_SIDE = 20
// A story above with another outline than the story below, so their faces are cut up differently.
const REACH_OUT_MM = 1234
const UP = new THREE.Vector3(0, 1, 0)
// A click from the camera is a ray on a slant, and two faces in one plane can tie one way straight
// up and the other way on a slant.
const EYES_MM = [EYE_MM, 1600]
const LEAN_RUN_MM = 1000
const LEANS = [
  { x: 0, z: 0 },
  { x: -0.4, z: 0.21 },
  { x: 0.05, z: 0.71 },
  { x: -0.61, z: 0.02 },
]
const SIGHTS = EYES_MM.flatMap((eye) => LEANS.map((lean) => ({ eye, lean })))

const storyAt = (id: string, elevation: number, reachOut = 0): Floor =>
  floorWithWalls(
    id,
    elevation,
    rectangleWalls(
      id,
      { x: -reachOut, y: -reachOut },
      { width: WIDE_ROOM.width + 2 * reachOut, depth: WIDE_ROOM.depth + 2 * reachOut },
    ),
  )

const GROUND = storyAt('ground', 0)
const UPPER = storyAt('upper', STORY_MM, REACH_OUT_MM)
const BASEMENT = storyAt('basement', -STORY_MM)
const GROUND_OVER_BASEMENT = storyAt('ground', 0, REACH_OUT_MM)

const FLOOR_ORDERS = [
  { order: 'ground, upper', floors: [GROUND, UPPER], lower: GROUND },
  { order: 'upper, ground', floors: [UPPER, GROUND], lower: GROUND },
  { order: 'ground, basement', floors: [GROUND_OVER_BASEMENT, BASEMENT], lower: BASEMENT },
  { order: 'basement, ground', floors: [BASEMENT, GROUND_OVER_BASEMENT], lower: BASEMENT },
]

/** An even grid of plan points between two corners, the corners included. */
function gridBetween(low: Point, high: Point): Point[] {
  const at = (from: number, to: number, step: number): number =>
    from + ((to - from) * step) / (POINTS_PER_SIDE - 1)
  const steps = Array.from({ length: POINTS_PER_SIDE }, (_, step) => step)
  return steps.flatMap((i) =>
    steps.map((j) => ({ x: at(low.x, high.x, i), y: at(low.y, high.y, j) })),
  )
}

const IN_THE_ROOM = gridBetween({ x: 800, y: 800 }, { x: 5200, y: 3200 })

function sceneRoot(project: Project, paint?: Project['paint']): THREE.Object3D {
  const { root } = sceneOnce(deriveSceneGraph(project), { paint })
  root.updateMatrixWorld(true)
  return root
}

function rayUp({ x, y }: Point, height: number): THREE.Raycaster {
  return new THREE.Raycaster(new THREE.Vector3(x, height, -y), UP)
}

/** A ray from a height over the floor to the point of the ceiling over `point`. */
function rayToCeiling(point: Point, elevation: number, { eye, lean }: (typeof SIGHTS)[number]) {
  const from = new THREE.Vector3(
    point.x - lean.x * LEAN_RUN_MM,
    elevation + eye,
    -point.y - lean.z * LEAN_RUN_MM,
  )
  const target = new THREE.Vector3(point.x, elevation + CEILING_MM, -point.y)
  return new THREE.Raycaster(from, target.sub(from).normalize())
}

/** How many of the rays up to the ceiling pick each surface. */
function surfacesPickedFrom(root: THREE.Object3D, elevation: number, points: readonly Point[]) {
  const tally: Record<string, number> = {}
  for (const sight of SIGHTS) {
    for (const point of points) {
      const { surface } = pickScene(rayToCeiling(point, elevation, sight), root)
      const picked = surface === null ? 'nothing' : surfaceKey(surface)
      tally[picked] = (tally[picked] ?? 0) + 1
    }
  }
  return tally
}

/** The role and depth bias of everything a ray meets in the ceiling plane, nearest first. */
function facesInThePlane(root: THREE.Object3D, point: Point, plane: number) {
  return rayUp(point, plane - EYE_MM)
    .intersectObject(root, true)
    .filter((hit) => Math.abs(hit.point.y - plane) < PLANE_REACH_MM)
    .map((hit) => {
      const { material } = hit.object as THREE.Mesh
      const drawn = Array.isArray(material) ? material[hit.face!.materialIndex]! : material
      return { role: drawn.name, biased: drawn.polygonOffset }
    })
}

describe.each(FLOOR_ORDERS)(
  'a ceiling under the story above, with the floors listed $order',
  ({ floors, lower }) => {
    const graph = deriveSceneGraph(projectOf(floors))
    const room = roomAt(graph, lower.id, { x: 1000, y: 1500 })
    const ceiling = roomSurfaceRef('room-ceiling', room)
    const ofStory = surfaceKey({ kind: 'ceiling', floorId: lower.id })
    const painted = { [ofStory]: solidTreatment(colorFromHex('#225588'), 'matte') }

    it.each([
      ['unpainted', undefined],
      ['painted', painted],
    ])('is what a ray up picks everywhere in the room, %s', (_finish, paint) => {
      const root = sceneRoot(projectOf(floors), paint)

      const picked = surfacesPickedFrom(root, lower.elevation, IN_THE_ROOM)

      expect(picked).toEqual({ [surfaceKey(ceiling)]: IN_THE_ROOM.length * SIGHTS.length })
    })

    it('draws in front of the slab base that shares its plane', () => {
      const root = sceneRoot(projectOf(floors))

      const faces = facesInThePlane(root, { x: 1000, y: 1500 }, lower.elevation + CEILING_MM)

      expect(faces).toEqual([
        { role: 'base', biased: false },
        { role: 'slabBase', biased: true },
      ])
    })
  },
)

// An invented porch in front of the ground story, its plate at the ceiling height, under an upper
// story that reaches out over it.
const PORCH_NORTH_MM = -57
const PORCH_DEPTH_MM = 2400
const OVERHANG_MM = 2600

const porch = samplePorch({
  outline: samplePorch().outline.map((edge) => ({
    ...edge,
    start: { x: edge.start.x, y: edge.start.y + PORCH_NORTH_MM - PORCH_DEPTH_MM },
  })),
  plateHeight: CEILING_MM,
})
const PORCH_STORY: Floor = { ...GROUND, porches: [porch] }
const OVERHANGING_STORY = floorWithWalls(
  'upper',
  STORY_MM,
  rectangleWalls(
    'upper',
    { x: 0, y: -OVERHANG_MM },
    { width: WIDE_ROOM.width, depth: WIDE_ROOM.depth + OVERHANG_MM },
  ),
)
const ON_THE_PORCH = gridBetween({ x: 800, y: -1800 }, { x: 5200, y: -800 })

describe.each([
  ['ground, upper', [PORCH_STORY, OVERHANGING_STORY]],
  ['upper, ground', [OVERHANGING_STORY, PORCH_STORY]],
])('a porch ceiling under an upper room, with the floors listed %s', (_order, floors) => {
  const ceiling = samplePorchNode().surfaces.ceiling

  it('is what a ray up picks everywhere on the porch', () => {
    const picked = surfacesPickedFrom(sceneRoot(projectOf(floors)), 0, ON_THE_PORCH)

    expect(picked).toEqual({ [surfaceKey(ceiling)]: ON_THE_PORCH.length * SIGHTS.length })
  })

  it('draws in front of the slab base that shares its plane', () => {
    const root = sceneRoot(projectOf(floors))

    const faces = facesInThePlane(root, { x: 1000, y: -1200 }, CEILING_MM)

    expect(faces).toEqual([
      { role: 'trim', biased: false },
      { role: 'slabBase', biased: true },
    ])
  })
})
