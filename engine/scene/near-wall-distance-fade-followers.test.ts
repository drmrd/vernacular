import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import {
  linePath,
  type Point,
  type SceneGraph,
  type RoomSceneNode,
  type WallSceneNode,
  type FurnitureSceneNode,
} from '../../core'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { FURNITURE_OPACITY } from '../materials/role-appearance'
import { buildScene } from './build-scene'
import {
  updateNearWallTransparency,
  type ConditionalFillFadeTarget,
  type NearWallTarget,
} from './near-wall-transparency'
import { enrollNearWallTargets } from './near-wall-transparency-enrollment'
import { FADED_OPACITY, roomWithDoorGraph } from './near-wall-transparency-test-support'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

const SCALE = { diagonal: 10000 }
const EYE_HEIGHT = 1200
const OPAQUE = 1
const OPACITY_DIGITS = 6

// The door room's bottom wall runs along world z = 0 and the open air is at positive z.
// A camera level with it, 2750 out, stands 0.275 diagonals away: halfway down the ramp.
const HALFWAY = new THREE.Vector3(2000, EYE_HEIGHT, 2750)
const HALF_AMOUNT = 0.5

const opacityAt = (baseline: number, amount: number): number =>
  THREE.MathUtils.lerp(baseline, FADED_OPACITY, amount)

function enrolled(graph: SceneGraph) {
  const root = buildScene(graph, new NeutralMaterialProvider())
  const targets = enrollNearWallTargets(root, graph)
  return { root, targets }
}

/** The opacity of every material of every mesh at or under an object tagged `entityId`. */
function opacitiesOf(root: THREE.Object3D, entityId: string): number[] {
  const meshes = new Set<THREE.Mesh>()
  root.traverse((object) => {
    if (object.userData.entityId !== entityId) return
    object.traverse((part) => {
      if (part instanceof THREE.Mesh) meshes.add(part)
    })
  })
  expect(meshes.size).toBeGreaterThan(0)
  return [...meshes].flatMap((mesh) =>
    [mesh.material].flat().map((material: THREE.Material) => material.opacity),
  )
}

function expectOpacity(opacities: number[], expected: number): void {
  for (const opacity of opacities) expect(opacity).toBeCloseTo(expected, OPACITY_DIGITS)
}

describe('what rides with an exterior run in the near-wall distance fade', () => {
  it("gives an opening in a run the run's opacity on the ramp", () => {
    const { root, targets } = enrolled(roomWithDoorGraph())

    updateNearWallTransparency(targets, HALFWAY, SCALE)

    const runOpacity = opacityAt(OPAQUE, HALF_AMOUNT)
    expectOpacity(opacitiesOf(root, 'wall:bottom'), runOpacity)
    expectOpacity(opacitiesOf(root, 'opening:door'), runOpacity)
  })

  it("gives furniture attached to a run the run's opacity on the ramp", () => {
    const wardrobe: SceneGraph['furniture'][number] = sceneNode<FurnitureSceneNode>({
      id: 'furniture:wardrobe',
      kind: 'furniture',
      floorId: 'g',
      footprintCorners: [
        { x: 200, y: 100 },
        { x: 800, y: 100 },
        { x: 800, y: 700 },
        { x: 200, y: 700 },
      ],
      elevationZ: 0,
      height: 1800,
      assetRef: { scope: 'user', contentHash: 'hash-of-a-test-piece' },
    })
    const { root, targets } = enrolled(
      sceneGraph({ ...roomWithDoorGraph(), furniture: [wardrobe] }),
    )

    updateNearWallTransparency(targets, HALFWAY, SCALE)

    expectOpacity(opacitiesOf(root, 'wardrobe'), opacityAt(FURNITURE_OPACITY, HALF_AMOUNT))
  })
})

const SIDE = 4000
const CORNER: Point = { x: SIDE, y: 0 }
const FAR_END: Point = { x: 2 * SIDE, y: 0 }

type WallName = 'west' | 'east' | 'north'

const wallEnds: Record<WallName, [Point, Point]> = {
  west: [{ x: 0, y: 0 }, CORNER],
  east: [CORNER, FAR_END],
  north: [CORNER, { x: SIDE, y: SIDE }],
}

const westRoom: Point[] = [{ x: 0, y: 0 }, CORNER, { x: SIDE, y: SIDE }, { x: 0, y: SIDE }]
/** A second room that touches the north wall only at the corner, so that wall stays exterior. */
const roomClearOfNorthWall: Point[] = [CORNER, FAR_END, { x: 2 * SIDE, y: SIDE }]
/** A second room along the north wall, which makes that wall interior and holds the fill. */
const roomAlongNorthWall: Point[] = [
  CORNER,
  FAR_END,
  { x: 2 * SIDE, y: SIDE },
  { x: SIDE, y: SIDE },
]

/** Three walls meeting at one corner, with a room west of the north wall and one east of it. */
function junctionGraph(eastRoom: Point[], order: WallName[]): SceneGraph {
  return sceneGraph({
    nodes: [{ id: 'floor:g', kind: 'floor', name: 'Ground', elevation: 0 }],
    walls: order.map((name) =>
      sceneNode<WallSceneNode>({
        id: `wall:${name}`,
        kind: 'wall',
        floorId: 'g',
        path: linePath(...wallEnds[name]),
        thickness: 200,
        height: 2400,
      }),
    ),
    rooms: [westRoom, eastRoom].map((polygon, index) =>
      sceneNode<RoomSceneNode>({
        id: `room:${index}`,
        kind: 'room',
        floorId: 'g',
        polygon,
        clearPolygon: polygon,
        area: 1,
        ceilingHeight: 2400,
      }),
    ),
    underlays: [],
    openings: [],
    dimensions: [],
    stairs: [],
    furniture: [],
  })
}

function junction(eastRoom: Point[], order: WallName[] = ['west', 'east', 'north']) {
  const { root, targets } = enrolled(junctionGraph(eastRoom, order))
  const fillOf = (kind: NearWallTarget['kind']) => {
    const fills = targets.filter((target) => target.kind === kind)
    expect(fills).toHaveLength(1)
    return fills[0]!.materials.map((record) => record.material)
  }
  const wallOpacities = (name: WallName) => opacitiesOf(root, `wall:${name}`)
  return { targets, fillOf, wallOpacities }
}

const appearanceOf = (materials: THREE.Material[]) =>
  materials.map(({ opacity, transparent, depthWrite }) => ({ opacity, transparent, depthWrite }))

const solid = { opacity: OPAQUE, transparent: false, depthWrite: true }

// Outside all three walls: 2000 from the east run (0.2 diagonals, amount 1) and 2900 from
// the corner where the west and north runs end (0.29 diagonals, amount 0.4).
const OUTSIDE_EVERY_RUN = new THREE.Vector3(SIDE + 2100, EYE_HEIGHT, 2000)
const LEAST_AMOUNT = 0.4
// Outside the west and east runs, close to both, but on the room side of the north run.
const BEHIND_NORTH_RUN = new THREE.Vector3(SIDE - 1100, EYE_HEIGHT, 1000)

describe('a junction fill in the near-wall distance fade', () => {
  it('fades a conditional junction fill no further than its least faded run', () => {
    const orders: WallName[][] = [
      ['east', 'west', 'north'],
      ['west', 'north', 'east'],
    ]
    for (const order of orders) {
      const { targets, fillOf, wallOpacities } = junction(roomClearOfNorthWall, order)

      updateNearWallTransparency(targets, OUTSIDE_EVERY_RUN, SCALE)

      const leastFaded = opacityAt(OPAQUE, LEAST_AMOUNT)
      expectOpacity(wallOpacities('east'), FADED_OPACITY)
      expectOpacity(wallOpacities('west'), leastFaded)
      expectOpacity(wallOpacities('north'), leastFaded)
      for (const material of fillOf('conditional-fill')) {
        expect(material.opacity).toBeCloseTo(leastFaded, OPACITY_DIGITS)
        expect(material).toMatchObject({ transparent: true, depthWrite: false })
      }
    }
  })

  it('keeps a conditional junction fill solid when one of its runs does not face the camera', () => {
    const { targets, fillOf, wallOpacities } = junction(roomClearOfNorthWall)

    updateNearWallTransparency(targets, BEHIND_NORTH_RUN, SCALE)

    expectOpacity(wallOpacities('west'), FADED_OPACITY)
    expectOpacity(wallOpacities('north'), OPAQUE)
    for (const appearance of appearanceOf(fillOf('conditional-fill'))) {
      expect(appearance).toEqual(solid)
    }
  })

  it('keeps the direction-only fade of a conditional junction fill without a distance scale', () => {
    const { targets, fillOf } = junction(roomClearOfNorthWall)

    updateNearWallTransparency(targets, OUTSIDE_EVERY_RUN)

    for (const material of fillOf('conditional-fill')) {
      expect(material.opacity).toBe(FADED_OPACITY)
    }
  })

  it('keeps a conditional junction fill with no incident run solid at any distance', () => {
    const material = new THREE.MeshStandardMaterial()
    const noRuns: ConditionalFillFadeTarget = {
      kind: 'conditional-fill',
      materials: [{ material, baseline: solid }],
      point: { x: 0, z: 0 },
      incidentFacings: [],
    }

    updateNearWallTransparency([noRuns], new THREE.Vector3(0, 0, 0), SCALE)

    expect(appearanceOf([material])).toEqual([solid])
  })

  it('keeps a held junction fill solid with the camera on the ramp', () => {
    const { targets, fillOf, wallOpacities } = junction(roomAlongNorthWall)

    updateNearWallTransparency(targets, OUTSIDE_EVERY_RUN, SCALE)

    expectOpacity(wallOpacities('west'), opacityAt(OPAQUE, LEAST_AMOUNT))
    for (const appearance of appearanceOf(fillOf('held-fill'))) {
      expect(appearance).toEqual(solid)
    }
  })
})
