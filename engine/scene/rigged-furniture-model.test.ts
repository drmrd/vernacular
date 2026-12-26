import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as THREE from 'three'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  furnitureFootprintCorners,
  planToWorld,
  type FurnitureSceneNode,
  type Point,
} from '../../core'
import { sceneNode } from '../../core/scene/scene-node-test-support'
import { readPositions } from '../testing'
import { countFrees, totalFrees } from './dispose-count-test-support'
import {
  buildFurnitureModelGroup,
  parseFurnitureModel,
  UnusableFurnitureModelError,
} from './furniture-model'
import { pickScene } from './pick-scene'
import {
  afterQuarterTurn,
  boxCorners,
  drawnVertices,
  meshesOf,
  meshNamed,
  PLAIN_MESH,
  placesOf,
  POSE_SHIFT_M,
  POSED_SIZE_M,
  RIGGED_MESH,
  riggedModelBytes,
  STORED_SIZE_M,
  storedTangents,
  type RiggedModelOptions,
} from './rigged-model-test-support'
import { createSelectionOutlineGroup, reconcileSelectionOutline } from './selection-outline'

// The loader is wrapped, not replaced, so a test can see the tree as the file gives it.
const loader = vi.hoisted(() => ({ onLoad: (() => {}) as (root: unknown) => void }))

vi.mock('../loaders/gltf-loader', async (importOriginal) => {
  const original = await importOriginal<{
    parseGltfBytes: (buffer: ArrayBuffer) => Promise<unknown>
  }>()
  return {
    parseGltfBytes: async (buffer: ArrayBuffer) => {
      const root = await original.parseGltfBytes(buffer)
      loader.onLoad(root)
      return root
    },
  }
})

beforeEach(() => {
  loader.onLoad = () => {}
})

const CUBE_GLB = resolve(dirname(fileURLToPath(import.meta.url)), '../../e2e/fixtures/cube.glb')
const MM_PER_M = 1000
/** The footprint and height that the posed box fills at a thousand millimeters to the meter. */
const FOOTPRINT = { width: POSED_SIZE_M.x * MM_PER_M, depth: POSED_SIZE_M.z * MM_PER_M }
const HEIGHT = POSED_SIZE_M.y * MM_PER_M
const APART_MM = 5000
const TURN_DEGREES = 30
const RADIANS_PER_DEGREE = Math.PI / 180
const NUDGE_MM = 1000
const OVERHEAD_MM = 6000
const DIRECTION_PRECISION = 100

interface Piece {
  node: FurnitureSceneNode
  group: THREE.Group
  position: Point
  rotation: number
}

function placePiece(
  template: THREE.Object3D,
  id: string,
  placement: Pick<Piece, 'position' | 'rotation'>,
): Piece {
  const { position, rotation } = placement
  const node = sceneNode<FurnitureSceneNode>({
    id: `furniture:${id}`,
    kind: 'furniture',
    floorId: 'g',
    footprintCorners: furnitureFootprintCorners(position, rotation, FOOTPRINT),
    elevationZ: 0,
    height: HEIGHT,
    assetRef: { scope: 'user', contentHash: 'rigged' },
  })
  return { node, group: buildFurnitureModelGroup(template.clone(true), node), ...placement }
}

/** Two copies of one parsed model, 5 m apart, the second turned by 30 degrees. */
async function twoPieces(options?: RiggedModelOptions) {
  const template = await parseFurnitureModel(riggedModelBytes(options))
  const first = placePiece(template, 'first', { position: { x: 0, y: 0 }, rotation: 0 })
  const second = placePiece(template, 'second', {
    position: { x: 0, y: APART_MM },
    rotation: TURN_DEGREES,
  })
  const scene = new THREE.Group().add(first.group, second.group)
  scene.updateMatrixWorld(true)
  return { scene, first, second }
}

/** The corners of the box around the drawn rigged mesh of a parsed model, in millimeters. */
function riggedBoundsOf(model: THREE.Object3D): string[] {
  model.updateMatrixWorld(true)
  const { min, max } = new THREE.Box3().setFromPoints(drawnVertices({ group: model }))
  return placesOf([min, max].map((corner) => corner.multiplyScalar(MM_PER_M)))
}

describe('a placed copy of a rigged model', () => {
  it.each([
    ['float positions', false],
    ['normalized 16-bit positions', true],
  ])('fills its own footprint and height, from %s', async (_name, quantized) => {
    const { first, second } = await twoPieces({ quantized })

    expect(placesOf(drawnVertices(first))).toEqual(placesOf(boxCorners(first)))
    expect(placesOf(drawnVertices(second))).toEqual(placesOf(boxCorners(second)))
  })

  it('moves without moving the other copy', async () => {
    const { scene, first, second } = await twoPieces()

    first.group.position.x += NUDGE_MM
    scene.updateMatrixWorld(true)

    const moved = boxCorners(first).map(({ x, y, z }) => ({ x: x + NUDGE_MM, y, z }))
    expect(placesOf(drawnVertices(first))).toEqual(placesOf(moved))
    expect(placesOf(drawnVertices(second))).toEqual(placesOf(boxCorners(second)))
  })

  it('is picked where it is drawn, and not where its stored box would be', async () => {
    const { scene, first, second } = await twoPieces()
    const pickDown = ({ x, y }: Point) => {
      const origin = new THREE.Vector3().copy(planToWorld({ x, y }, OVERHEAD_MM))
      const down = new THREE.Vector3(0, -1, 0)
      return pickScene(new THREE.Raycaster(origin, down), scene).element
    }
    const spot = ({ position, rotation }: Piece, along: number): Point => {
      return {
        x: position.x + along * Math.cos(rotation * RADIANS_PER_DEGREE),
        y: position.y + along * Math.sin(rotation * RADIANS_PER_DEGREE),
      }
    }
    // Clear of the small mesh in the middle, and of the diagonals of the two top faces.
    const offMiddle = (STORED_SIZE_M.x * MM_PER_M) / 4
    const storedMiddle = -POSE_SHIFT_M * MM_PER_M

    for (const piece of [first, second]) {
      expect(pickDown(spot(piece, offMiddle * 2))).toEqual(piece.node.element)
      expect(pickDown(spot(piece, storedMiddle + offMiddle))).toBeNull()
    }
  })

  it('is outlined along its drawn box', async () => {
    const { scene, second } = await twoPieces()
    const outline = createSelectionOutlineGroup()

    reconcileSelectionOutline(scene, new Set([second.node.id]), outline)
    outline.updateMatrixWorld(true)

    const ends = (outline.children as THREE.LineSegments[]).flatMap(({ geometry, matrixWorld }) =>
      readPositions(geometry).map(({ x, y, z }) =>
        new THREE.Vector3(x, y, z).applyMatrix4(matrixWorld),
      ),
    )
    const corners = boxCorners(second).map((corner) => new THREE.Vector3().copy(corner))
    const boundsOf = (points: THREE.Vector3[]) => {
      const { min, max } = new THREE.Box3().setFromPoints(points)
      return placesOf([min, max])
    }
    expect(placesOf(ends)).toEqual(expect.arrayContaining(placesOf(corners)))
    expect(boundsOf(ends)).toEqual(boundsOf(corners))
  })

  it('turns its normals and tangents with the pose', async () => {
    const { first } = await twoPieces()
    const mesh = meshNamed(first.group, RIGGED_MESH)
    const drawn = drawnVertices(first)
    const corners = Array.from(mesh.geometry.getIndex()!.array)
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld)
    const rounded = (direction: THREE.Vector3) =>
      placesOf([direction.normalize().multiplyScalar(DIRECTION_PRECISION)])[0]
    const faceNormalAt = (_: number, at: number) => {
      const start = at - (at % 3)
      const [a, b, c] = corners.slice(start, start + 3).map((vertex) => drawn[vertex]!)
      return rounded(new THREE.Triangle(a, b, c).getNormal(new THREE.Vector3()))
    }
    const normalAt = (vertex: number) => {
      const normal = mesh.geometry.getAttribute('normal')
      return rounded(
        new THREE.Vector3().fromBufferAttribute(normal, vertex).applyMatrix3(normalMatrix),
      )
    }
    const tangentAt = (vertex: number) => {
      const tangent = mesh.geometry.getAttribute('tangent')
      const direction = new THREE.Vector3().fromBufferAttribute(tangent, vertex)
      return `${rounded(direction.transformDirection(mesh.matrixWorld))} ${tangent.getW(vertex)}`
    }
    const stored = storedTangents()

    expect(corners.map(normalAt)).toEqual(corners.map(faceNormalAt))
    expect(corners.map(tangentAt)).toEqual(
      corners.map((vertex) => `${rounded(afterQuarterTurn(stored[vertex]!))} 1`),
    )
  })
})

describe('parsing a rigged model', () => {
  it('leaves no skinned mesh, and keeps the names and materials of the meshes', async () => {
    let materials: unknown[] = []
    const namesAndMaterials = (root: THREE.Object3D) =>
      meshesOf(root).map((mesh) => [mesh.name, mesh.material] as const)
    loader.onLoad = (root) => {
      materials = namesAndMaterials(root as THREE.Object3D).map(([, material]) => material)
    }

    const model = await parseFurnitureModel(riggedModelBytes())

    expect(meshesOf(model).filter((mesh) => mesh instanceof THREE.SkinnedMesh)).toEqual([])
    expect(namesAndMaterials(model).map(([name]) => name)).toEqual([RIGGED_MESH, PLAIN_MESH])
    namesAndMaterials(model).forEach(([, material], at) => expect(material).toBe(materials[at]))
  })

  it('draws a moved mesh node where an unmoved one is drawn, with its child', async () => {
    const child = new THREE.Object3D()
    child.position.set(1, 2, 3)
    let childAsRead: number[] = []
    loader.onLoad = (root) => {
      meshNamed(root as THREE.Object3D, RIGGED_MESH).add(child)
      ;(root as THREE.Object3D).updateMatrixWorld(true)
      childAsRead = child.matrixWorld.toArray()
    }

    const model = await parseFurnitureModel(riggedModelBytes({ moved: true }))

    expect(riggedBoundsOf(model)).toEqual(['2000,0,-500', '4000,1000,500'])
    expect(child.parent).toBe(meshNamed(model, RIGGED_MESH))
    expect(child.parent).not.toBeInstanceOf(THREE.SkinnedMesh)
    expect(child.matrixWorld.toArray()).toEqual(childAsRead)
  })

  it('holds a morph of the file once, and no morph attributes', async () => {
    const model = await parseFurnitureModel(riggedModelBytes({ morphed: true }))

    expect(riggedBoundsOf(model)).toEqual(['1000,0,-500', '4000,1000,500'])
    expect(meshNamed(model, RIGGED_MESH).geometry.morphAttributes).toEqual({})
  })

  it('gives normals of length 1 when the inverse bind matrices scale', async () => {
    const model = await parseFurnitureModel(riggedModelBytes({ quantized: true }))

    const normals = meshNamed(model, RIGGED_MESH).geometry.getAttribute('normal')
    for (let at = 0; at < normals.count; at += 1) {
      expect(new THREE.Vector3().fromBufferAttribute(normals, at).length()).toBeCloseTo(1)
    }
  })

  it('frees the geometry and the skeleton that it replaces', async () => {
    let frees: ReturnType<typeof countFrees> = new Map()
    let skeletonFreed: ReturnType<typeof vi.spyOn> | undefined
    loader.onLoad = (root) => {
      const rigged = meshNamed(root as THREE.Object3D, RIGGED_MESH) as THREE.SkinnedMesh
      frees = countFrees([rigged.geometry])
      skeletonFreed = vi.spyOn(rigged.skeleton, 'dispose')
    }

    await parseFurnitureModel(riggedModelBytes())

    expect(totalFrees(frees)).toBe(1)
    expect(skeletonFreed).toHaveBeenCalled()
  })

  it('leaves a mesh without a skin as the same object with the same geometry', async () => {
    let plain: THREE.Mesh | undefined
    let geometry: THREE.BufferGeometry | undefined
    loader.onLoad = (root) => {
      plain = meshNamed(root as THREE.Object3D, PLAIN_MESH)
      geometry = plain.geometry
    }

    const model = await parseFurnitureModel(riggedModelBytes())

    expect(meshNamed(model, PLAIN_MESH)).toBe(plain)
    expect(meshNamed(model, PLAIN_MESH).geometry).toBe(geometry)
  })

  it('gives a model with no skin the tree as it was read', async () => {
    const partsOf = (root: THREE.Object3D) => {
      const parts: unknown[] = []
      root.traverse((object) => {
        parts.push(object, object.parent, (object as Partial<THREE.Mesh>).geometry)
      })
      return parts
    }
    let asRead: unknown[] = []
    loader.onLoad = (root) => {
      asRead = partsOf(root as THREE.Object3D)
    }

    const model = await parseFurnitureModel(new Uint8Array(readFileSync(CUBE_GLB)))

    expect(partsOf(model)).toHaveLength(asRead.length)
    partsOf(model).forEach((part, at) => expect(part).toBe(asRead[at]))
  })

  it('rejects a model whose posed shape is flat', async () => {
    await expect(parseFurnitureModel(riggedModelBytes({ flat: true }))).rejects.toBeInstanceOf(
      UnusableFurnitureModelError,
    )
  })
})
