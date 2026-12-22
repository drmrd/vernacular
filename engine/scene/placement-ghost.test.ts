import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { planToWorld, type GhostPrism, type PlacementGhost } from '../../core'
import { aimSceneAt, createPlacementGhostGroup, reconcilePlacementGhost } from '../index'
import { sceneOnce } from '../testing'
import { GROUND_FLOOR_ID, floorNode, graphOf } from '../scene-view/scene-view-test-support'

import { cameraFacingTheWall, rootOfTheWall } from './aim-scene-test-support'
import { collectResources } from './dispose-object'
import { countFrees, totalFrees } from './dispose-count-test-support'
import { isFadedForPicking } from './faded-for-picking'
import { updateNearWallTransparency } from './near-wall-transparency'
import { enrollNearWallTargets } from './near-wall-transparency-enrollment'
import { CAMERA_OUTSIDE, isFaded, roomWithDoorGraph } from './near-wall-transparency-test-support'
import { pickSceneAt } from './pick-scene'
import { sceneBounds } from './scene-bounds'
import { horizontalWall } from './wall-test-support'
import { worldAt } from './wall-winding-test-support'

// The ghost of the steps a tool is about to place: see-through prisms drawn beside the built scene,
// never in it (ADR-0292).

const GHOST_COLOR = '#c8a25a'
const SNAPPED_OPACITY = 0.45
const FLOATING_OPACITY = 0.2
const OPACITY_PRECISION = 6
const BOX_PRECISION = 3

const TREAD_WIDTH = 1200
const TREAD_DEPTH = 280
const GRADE = -1200
const TREAD_TOPS = [-700, -950, -1100]
const RAY_HEIGHT = 1000

/** A tread out from the deck: counterclockwise in plan, `index` treads of depth from the deck. */
function treadPrism(index: number, top: number): GhostPrism {
  const near = -index * TREAD_DEPTH
  const far = near - TREAD_DEPTH
  return {
    footprint: [
      { x: 0, y: far },
      { x: TREAD_WIDTH, y: far },
      { x: TREAD_WIDTH, y: near },
      { x: 0, y: near },
    ],
    bottom: GRADE,
    top,
  }
}

const threeTreads = (): GhostPrism[] => TREAD_TOPS.map((top, index) => treadPrism(index, top))

function ghostOf(prisms: GhostPrism[], snapped = true): PlacementGhost {
  return { prisms, color: GHOST_COLOR, snapped }
}

function drawn(ghost: PlacementGhost | null): THREE.Group {
  const group = createPlacementGhostGroup()
  reconcilePlacementGhost(group, ghost)
  group.updateMatrixWorld(true)
  return group
}

function meshesOf(group: THREE.Group): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = []
  group.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object)
  })
  return meshes
}

function edgeLinesOf(group: THREE.Group): THREE.LineSegments[] {
  const lines: THREE.LineSegments[] = []
  group.traverse((object) => {
    if (object instanceof THREE.LineSegments) lines.push(object)
  })
  return lines
}

function materialOf(mesh: THREE.Mesh): THREE.Material {
  if (Array.isArray(mesh.material)) throw new Error('expected one material per ghost mesh')
  return mesh.material
}

/** The world box of an object, listed by its extent along plan y (world z). */
function boxOf(object: THREE.Object3D): THREE.Box3 {
  return new THREE.Box3().setFromObject(object)
}

const byDepth = (a: THREE.Box3, b: THREE.Box3): number => a.min.z - b.min.z

function expectBox(actual: THREE.Box3, prism: GhostPrism): void {
  const xs = prism.footprint.map((point) => planToWorld(point, 0).x)
  const zs = prism.footprint.map((point) => planToWorld(point, 0).z)
  expect(actual.min.x).toBeCloseTo(Math.min(...xs), BOX_PRECISION)
  expect(actual.max.x).toBeCloseTo(Math.max(...xs), BOX_PRECISION)
  expect(actual.min.y).toBeCloseTo(prism.bottom, BOX_PRECISION)
  expect(actual.max.y).toBeCloseTo(prism.top, BOX_PRECISION)
  expect(actual.min.z).toBeCloseTo(Math.min(...zs), BOX_PRECISION)
  expect(actual.max.z).toBeCloseTo(Math.max(...zs), BOX_PRECISION)
}

describe('createPlacementGhostGroup', () => {
  it('starts empty and attached to nothing', () => {
    const group = createPlacementGhostGroup()

    expect(group.children).toHaveLength(0)
    expect(group.parent).toBeNull()
  })
})

describe('reconcilePlacementGhost', () => {
  it('draws one mesh for each prism, standing where the prism says in world millimeters', () => {
    const prisms = threeTreads()

    const group = drawn(ghostOf(prisms))

    const boxes = meshesOf(group).map(boxOf).sort(byDepth)
    expect(boxes).toHaveLength(prisms.length)
    const expected = [...prisms].sort(
      (a, b) => Math.min(...b.footprint.map((p) => p.y)) - Math.min(...a.footprint.map((p) => p.y)),
    )
    boxes.forEach((box, index) => expectBox(box, expected[index]!))
  })

  it('traces the edges of each prism with a line at full strength', () => {
    const group = drawn(ghostOf(threeTreads()))

    const lines = edgeLinesOf(group)
    expect(lines).toHaveLength(threeTreads().length)
    for (const line of lines) {
      const material = line.material as THREE.LineBasicMaterial
      expect(material.opacity).toBe(1)
    }
    const meshBoxes = meshesOf(group).map(boxOf).sort(byDepth)
    const lineBoxes = lines.map(boxOf).sort(byDepth)
    lineBoxes.forEach((box, index) => {
      expect(box.min.toArray()).toEqual(meshBoxes[index]!.min.toArray())
      expect(box.max.toArray()).toEqual(meshBoxes[index]!.max.toArray())
    })
  })

  it('shows the top of a prism to a ray from above, so the faces point outward', () => {
    const group = drawn(ghostOf([treadPrism(0, TREAD_TOPS[0]!)]))
    const middle = planToWorld({ x: TREAD_WIDTH / 2, y: -TREAD_DEPTH / 2 }, 0)
    const ray = new THREE.Raycaster(
      new THREE.Vector3(middle.x, TREAD_TOPS[0]! + RAY_HEIGHT, middle.z),
      new THREE.Vector3(0, -1, 0),
    )

    const [nearest] = ray
      .intersectObject(group, true)
      .filter((hit) => hit.object instanceof THREE.Mesh)

    expect(nearest?.point.y).toBeCloseTo(TREAD_TOPS[0]!, BOX_PRECISION)
  })

  it('is unlit, see-through, tested against depth, and writes no depth, in the ghost color', () => {
    const group = drawn(ghostOf(threeTreads()))

    for (const mesh of meshesOf(group)) {
      const material = materialOf(mesh)
      expect(material).toBeInstanceOf(THREE.MeshBasicMaterial)
      expect(material.transparent).toBe(true)
      expect(material.depthWrite).toBe(false)
      expect(material.depthTest).toBe(true)
      expect((material as THREE.MeshBasicMaterial).color.getHex()).toBe(
        new THREE.Color(GHOST_COLOR).getHex(),
      )
    }
  })

  it.each([
    ['a snapped ghost', true, SNAPPED_OPACITY],
    ['a floating ghost', false, FLOATING_OPACITY],
  ])('draws %s at its own opacity', (_name, snapped, opacity) => {
    const group = drawn(ghostOf(threeTreads(), snapped))

    for (const mesh of meshesOf(group)) {
      expect(materialOf(mesh).opacity).toBeCloseTo(opacity, OPACITY_PRECISION)
    }
  })

  it('draws a change of snapping and of color on the next reconcile', () => {
    const group = drawn(ghostOf(threeTreads(), true))

    reconcilePlacementGhost(group, { ...ghostOf(threeTreads(), false), color: '#336699' })

    for (const mesh of meshesOf(group)) {
      const material = materialOf(mesh) as THREE.MeshBasicMaterial
      expect(material.opacity).toBeCloseTo(FLOATING_OPACITY, OPACITY_PRECISION)
      expect(material.color.getHex()).toBe(new THREE.Color('#336699').getHex())
    }
  })

  it('casts and receives no shadow', () => {
    const group = drawn(ghostOf(threeTreads()))

    group.traverse((object) => {
      expect(object.castShadow).toBe(false)
      expect(object.receiveShadow).toBe(false)
    })
  })

  it('replaces the meshes for another ghost and frees the old geometries, edges, and materials', () => {
    const group = drawn(ghostOf(threeTreads()))
    const old = [...collectResources(group)]
    const frees = countFrees(old)

    reconcilePlacementGhost(group, ghostOf([treadPrism(0, TREAD_TOPS[0]!)]))

    expect(meshesOf(group)).toHaveLength(1)
    for (const resource of old) expect(frees.get(resource)).toBe(1)
    for (const mesh of meshesOf(group)) expect(old).not.toContain(mesh.geometry)
  })

  it('empties the group for no ghost and frees everything it held', () => {
    const group = drawn(ghostOf(threeTreads()))
    const held = [...collectResources(group)]
    const frees = countFrees(held)

    reconcilePlacementGhost(group, null)

    expect(group.children).toHaveLength(0)
    for (const resource of held) expect(frees.get(resource)).toBe(1)
  })

  it('builds nothing new for an equal ghost and frees nothing', () => {
    const group = drawn(ghostOf(threeTreads()))
    const before = [...group.children]
    const frees = countFrees([...collectResources(group)])

    reconcilePlacementGhost(group, ghostOf(threeTreads()))

    expect(group.children).toHaveLength(before.length)
    group.children.forEach((child, index) => expect(child).toBe(before[index]))
    expect(totalFrees(frees)).toBe(0)
  })
})

describe('the placement ghost beside a built scene', () => {
  const IN_FRONT_OF_THE_WALL: GhostPrism = {
    footprint: [
      { x: -100, y: -2100 },
      { x: 100, y: -2100 },
      { x: 100, y: -1900 },
      { x: -100, y: -1900 },
    ],
    bottom: -500,
    top: 500,
  }

  const ON_THE_RAY_TO_THE_WALL: GhostPrism = {
    footprint: [
      { x: 1900, y: -1600 },
      { x: 2100, y: -1600 },
      { x: 2100, y: -1400 },
      { x: 1900, y: -1400 },
    ],
    bottom: 1000,
    top: 1400,
  }

  it('is never hit by the aim of the scene it stands beside, and joins nothing of it', () => {
    const scene = new THREE.Scene()
    const root = rootOfTheWall()
    scene.add(root)
    const request = {
      raycaster: new THREE.Raycaster(),
      camera: cameraFacingTheWall(),
      root,
      ndc: { x: 0, y: 0 },
      viewportHeightPx: 800,
    }
    const before = aimSceneAt(request)

    const group = createPlacementGhostGroup()
    scene.add(group)
    reconcilePlacementGhost(group, ghostOf([IN_FRONT_OF_THE_WALL]))
    scene.updateMatrixWorld(true)

    expect(aimSceneAt(request)).toEqual(before)
    expect(root.children).toHaveLength(1)
    expect(group.parent).toBe(scene)
  })

  it('is never picked, and leaves the bounds of the scene as they were', () => {
    const wallGraph = graphOf([floorNode(GROUND_FLOOR_ID, 0)], {
      walls: [horizontalWall({ floorId: GROUND_FLOOR_ID })],
    })
    const { root } = sceneOnce(wallGraph)
    const camera = new THREE.PerspectiveCamera(60, 1, 1, 20000)
    camera.position.copy(worldAt({ x: 2000, y: -3000 }, 1200))
    camera.lookAt(worldAt({ x: 2000, y: 0 }, 1200))
    camera.updateMatrixWorld(true)
    const pick = () =>
      pickSceneAt({ raycaster: new THREE.Raycaster(), camera, root, ndc: { x: 0, y: 0 } })
    const scene = new THREE.Scene()
    scene.add(root)
    root.updateMatrixWorld(true)
    const picked = pick()
    const bounds = sceneBounds(root)

    const group = createPlacementGhostGroup()
    scene.add(group)
    reconcilePlacementGhost(group, ghostOf([ON_THE_RAY_TO_THE_WALL]))
    scene.updateMatrixWorld(true)

    expect(picked.element).toEqual({ kind: 'wall', id: 'w1' })
    expect(pick()).toEqual(picked)
    expect(sceneBounds(root)).toEqual(bounds)
  })

  it('is not faded with the near wall, whose camera it shares', () => {
    const graph = roomWithDoorGraph()
    const root = sceneOnce(graph).root
    const targets = enrollNearWallTargets(root, graph)
    const group = createPlacementGhostGroup()
    reconcilePlacementGhost(group, ghostOf(threeTreads()))

    updateNearWallTransparency(targets, CAMERA_OUTSIDE)

    expect(isFaded(root)).toBe(true)
    for (const mesh of meshesOf(group)) {
      expect(isFadedForPicking(mesh)).toBe(false)
      expect(materialOf(mesh).opacity).toBeCloseTo(SNAPPED_OPACITY, OPACITY_PRECISION)
    }
  })
})
