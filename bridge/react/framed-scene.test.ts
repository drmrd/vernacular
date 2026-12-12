import { describe, it, expect } from 'vitest'
import {
  ONE_WALL_HEIGHT_MM,
  ONE_WALL_LENGTH_MM,
  ONE_WALL_THICKNESS_MM,
  groundFloorGraph,
  groundFloorNode,
  oneWallGraph,
} from './one-wall-graph-test-support'
import { findByEntityId, sceneOnce } from '../../engine/testing'
import type { FramedScene } from '../../engine'
import { updateNearWallTransparency } from '../../engine'
import {
  glassOpacityOf,
  opacitiesOf,
  squareRoomWithSouthWindow,
} from './near-wall-fade-test-support'
import {
  DEFAULT_CAMERA_POSE,
  builtinFinishes,
  cameraOutsideBuilding,
  colorFromHex,
  getEntry,
  solidTreatment,
  surfaceKey,
  type FurnitureSceneNode,
} from '../../core'
import type { RoomSceneNode, SceneGraph } from '../../core'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

// Reads the roughness of the 'top' material on the painted floor slab. The slab mesh is
// found by its floor surface ref, so an unrelated 'top'-named material (a wall cap, a
// junction fill) cannot shadow it whatever the subgroup assembly order. Structural so the
// bridge test does not import three.
function topRoughnessOf(root: unknown): number | undefined {
  let roughness: number | undefined
  ;(root as { traverse(cb: (object: unknown) => void): void }).traverse((object) => {
    const mesh = object as {
      material?: unknown
      userData?: { surface?: { kind?: string } }
    }
    if (mesh.userData?.surface?.kind !== 'floor' || !Array.isArray(mesh.material)) {
      return
    }
    const top = (mesh.material as { name: string; roughness: number }[]).find(
      (material) => material.name === 'top',
    )
    if (top !== undefined) {
      roughness = top.roughness
    }
  })
  return roughness
}

/** The root and the extent of the scene a view draws once, in one object. */
function drawnOnce(...args: Parameters<typeof sceneOnce>): FramedScene {
  const { root, extent } = sceneOnce(...args)
  return { root, ...extent }
}

describe('the scene a view draws once', () => {
  const wallLength = ONE_WALL_LENGTH_MM
  const height = ONE_WALL_HEIGHT_MM
  const graph = oneWallGraph(groundFloorNode(), { id: 'wall:w1' })

  it('frames the camera on the world bounds of a scene that has walls', () => {
    const { root, pose } = drawnOnce(graph)

    // The wall mesh is present in the built scene.
    expect(findByEntityId(root, 'wall:w1')).not.toBeNull()

    // The wall extrudes into a box spanning x in [0, L], y in [0, h],
    // z in [-t/2, t/2]; its center is (L/2, h/2, 0).
    const precision = 3
    expect(pose.target.x).toBeCloseTo(wallLength / 2, precision)
    expect(pose.target.y).toBeCloseTo(height / 2, precision)
    expect(pose.target.z).toBeCloseTo(0, precision)

    // The far plane reaches at least the bounding box's diagonal, so the
    // geometry stays inside the frustum; both planes are finite and positive.
    const diagonal = Math.hypot(wallLength, height, ONE_WALL_THICKNESS_MM)
    expect(pose.far).toBeGreaterThanOrEqual(diagonal)
    expect(Number.isFinite(pose.near)).toBe(true)
    expect(Number.isFinite(pose.far)).toBe(true)
    expect(pose.near).toBeGreaterThan(0)
    expect(pose.far).toBeGreaterThan(0)

    // The camera is pulled back from the geometry on every axis rather than
    // sitting on the origin.
    expect(pose.position.x).toBeGreaterThan(pose.target.x)
    expect(pose.position.y).toBeGreaterThan(pose.target.y)
    expect(pose.position.z).toBeGreaterThan(pose.target.z)
  })

  it('returns the scene world bounds alongside the framed pose', () => {
    const { bounds } = drawnOnce(graph)

    expect(bounds).not.toBeNull()
    expect(bounds?.max.x).toBeGreaterThan(bounds?.min.x ?? 0)
  })

  it('marks the shell meshes as shadow casters and receivers', () => {
    const { root } = sceneOnce(graph)

    // findByEntityId returns the wall mesh; read the shadow flags structurally so the
    // bridge test does not import three.
    const wall = findByEntityId(root, 'wall:w1') as {
      castShadow: boolean
      receiveShadow: boolean
    } | null
    expect(wall?.castShadow).toBe(true)
    expect(wall?.receiveShadow).toBe(true)
  })

  it('returns a finite default pose for a scene with no renderable geometry', () => {
    const graph = groundFloorGraph()

    const { pose } = drawnOnce(graph)

    // DEFAULT_CAMERA_POSE carries finite, non-NaN near/far, so this equality also
    // guards the empty-scene regression: an Infinity-valued bounds would frame to a
    // NaN pose that could never equal the fixed default.
    expect(pose).toEqual(DEFAULT_CAMERA_POSE)
  })

  it('prepares the exterior walls of a room for near-wall transparency', () => {
    const roomGraph: SceneGraph = sceneGraph({ ...squareRoomWithSouthWindow(height), openings: [] })

    // All four walls of the single room are exterior, so the build prepares one
    // near-wall-transparency target per wall.
    expect(drawnOnce(roomGraph).nearWallTargets).toHaveLength(4)
  })

  it('folds an opening on an exterior wall into its wall fade target', () => {
    const fadedOpacity = 0.1
    const { root, nearWallTargets } = drawnOnce(squareRoomWithSouthWindow(height))

    const group = findByEntityId(root, 'opening:window')
    expect(group).not.toBeNull()
    // The glass starts solid, so the fade below is what changes it.
    expect(glassOpacityOf(group)).not.toBe(fadedOpacity)

    // Camera outside the south wall (world z > 0, since plan y maps to world -z): it
    // fades, and its window with it.
    updateNearWallTransparency(nearWallTargets, { x: 2000, z: 3000 })

    expect(glassOpacityOf(group)).toBe(fadedOpacity)
  })

  it('folds furniture standing against an exterior wall into its wall fade target', () => {
    const fadedOpacity = 0.1
    const graph = squareRoomWithSouthWindow(height)
    // A wardrobe flush against the south wall's interior face (plan y = 100), plus a
    // free-standing table mid-room that must not join any wall's fade target.
    graph.furniture = [
      sceneNode<FurnitureSceneNode>({
        id: 'furniture:wardrobe',
        kind: 'furniture',
        floorId: 'g',
        footprintCorners: [
          { x: 500, y: 100 },
          { x: 1100, y: 100 },
          { x: 1100, y: 700 },
          { x: 500, y: 700 },
        ],
        elevationZ: 0,
        height: 1800,
        assetRef: { scope: 'user', contentHash: 'hash-of-a-wardrobe' },
      }),
      sceneNode<FurnitureSceneNode>({
        id: 'furniture:table',
        kind: 'furniture',
        floorId: 'g',
        footprintCorners: [
          { x: 1700, y: 1700 },
          { x: 2300, y: 1700 },
          { x: 2300, y: 2300 },
          { x: 1700, y: 2300 },
        ],
        elevationZ: 0,
        height: 750,
        assetRef: { scope: 'user', contentHash: 'hash-of-a-table' },
      }),
    ]
    const { root, nearWallTargets } = drawnOnce(graph)

    // Camera outside the south wall: the wall fades and the wardrobe against it
    // recedes with it, while the free-standing table keeps its own opacity.
    updateNearWallTransparency(nearWallTargets, { x: 2000, z: 3000 })

    // Furniture groups carry the RAW instance id (the furniture-builder convention).
    const wardrobe = findByEntityId(root, 'wardrobe')
    const table = findByEntityId(root, 'table')
    expect(wardrobe).not.toBeNull()
    expect(table).not.toBeNull()
    expect(opacitiesOf(wardrobe)).toEqual([fadedOpacity])
    expect(opacitiesOf(table)).not.toContain(fadedOpacity)
  })

  it('supplies the building top elevation so a camera above the roof still counts as outside', () => {
    const { roomPolygons, buildingTopWorld } = drawnOnce(squareRoomWithSouthWindow(height))

    // Plan (2000, 2000) sits squarely inside the room, but the camera hovers well above
    // the building's top elevation (the floor's 0mm elevation plus its 2400mm ceiling
    // height), so it counts as outside despite its interior plan position, and the fade
    // must not stand down.
    const cameraAboveRoof = { x: 2000, y: 8000, z: -2000 }
    expect(cameraOutsideBuilding(cameraAboveRoof, roomPolygons, buildingTopWorld)).toBe(true)
  })

  it('paints a room floor from the supplied paint store', () => {
    const floorId = 'g'
    const room: RoomSceneNode = sceneNode<RoomSceneNode>({
      id: 'room:r1',
      kind: 'room',
      floorId,
      polygon: [
        { x: 0, y: 0 },
        { x: 2000, y: 0 },
        { x: 2000, y: 2000 },
        { x: 0, y: 2000 },
      ],
      clearPolygon: [
        { x: 60, y: 60 },
        { x: 1940, y: 60 },
        { x: 1940, y: 1940 },
        { x: 60, y: 1940 },
      ],
      area: 1880 * 1880,
      ceilingHeight: 2400,
    })
    const paintedGraph: SceneGraph = sceneGraph({
      nodes: [{ id: 'floor:g', kind: 'floor', name: 'G', elevation: 0 }],
      walls: [],
      rooms: [room],
      underlays: [],
      openings: [],
      dimensions: [],
      stairs: [],
      furniture: [],
    })
    const hex = '#aa5500'
    const ref = { kind: 'floor', floorId } as const
    const paint = { [surfaceKey(ref)]: solidTreatment(colorFromHex(hex), 'matte') }

    const { root } = sceneOnce(paintedGraph, { paint })

    let topHex: string | undefined
    root.traverse((object) => {
      const mesh = object as unknown as { material?: unknown }
      if (Array.isArray(mesh.material)) {
        const top = (mesh.material as { name: string; color: { getHexString(): string } }[]).find(
          (material) => material.name === 'top',
        )
        if (top !== undefined) {
          topHex = top.color.getHexString()
        }
      }
    })
    expect(topHex).toBe('aa5500')
  })

  it('paints a room floor with the roughness of its gloss finish', () => {
    const floorId = 'g'
    const room: RoomSceneNode = sceneNode<RoomSceneNode>({
      id: 'room:r1',
      kind: 'room',
      floorId,
      polygon: [
        { x: 0, y: 0 },
        { x: 2000, y: 0 },
        { x: 2000, y: 2000 },
        { x: 0, y: 2000 },
      ],
      clearPolygon: [
        { x: 60, y: 60 },
        { x: 1940, y: 60 },
        { x: 1940, y: 1940 },
        { x: 60, y: 1940 },
      ],
      area: 1880 * 1880,
      ceilingHeight: 2400,
    })
    const paintedGraph: SceneGraph = sceneGraph({
      nodes: [{ id: 'floor:g', kind: 'floor', name: 'G', elevation: 0 }],
      walls: [],
      rooms: [room],
      underlays: [],
      openings: [],
      dimensions: [],
      stairs: [],
      furniture: [],
    })
    const hex = '#aa5500'
    const ref = { kind: 'floor', floorId } as const
    const paint = { [surfaceKey(ref)]: solidTreatment(colorFromHex(hex), 'gloss') }
    const glossRoughness = getEntry(builtinFinishes, 'gloss')?.roughness

    const { root } = sceneOnce(paintedGraph, { paint })

    expect(glossRoughness).toBeDefined()
    expect(topRoughnessOf(root)).toBe(glossRoughness)
  })
})

// Counts the edge-overlay lines under a built group, structurally so the bridge test
// does not import three. The surface edge overlay is the only build step that adds
// LineSegments to the scene.
function edgeLineCount(root: unknown): number {
  let count = 0
  ;(root as { traverse(cb: (object: { type: string }) => void): void }).traverse((object) => {
    if (object.type === 'LineSegments') count += 1
  })
  return count
}

describe('the edge overlay of the scene a view draws once', () => {
  const ceiling = 2400

  it('draws no surface edge overlay by default (an opt-in view toggle, ADR-0132)', () => {
    const { root } = sceneOnce(squareRoomWithSouthWindow(ceiling))

    expect(edgeLineCount(root)).toBe(0)
  })

  it('draws the surface edge overlay when the view option turns it on', () => {
    const { root } = sceneOnce(squareRoomWithSouthWindow(ceiling), { edgeOverlay: true })

    expect(edgeLineCount(root)).toBeGreaterThan(0)
  })
})
