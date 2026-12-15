/* eslint-disable max-lines --
 * One describe block per scene-graph entity kind (floors, stairs, walls, rooms,
 * underlays, furniture). The suite grows by one block per new node kind, and the
 * per-file line cap is not a meaningful constraint on a behavior-organized
 * projection test that already covers six entity kinds. */
import { describe, expect, it } from 'vitest'
import { FURNITURE_NODE_PREFIX, furnitureFootprintCorners } from '../../core'
import type { AssetReference } from '../model/asset-reference'
import {
  createEmptyProject,
  createFloor,
  createFurnitureInstance,
  createStair,
  createUnderlay,
  createWall,
  DEFAULT_CEILING_HEIGHT_MM,
  DEFAULT_WALL_THICKNESS_MM,
} from '../model/factories'
import { DEFAULT_GRADE_ELEVATION_MM } from '../model/site'
import type { Floor, Project, RoomOverride, RoomRecord, Underlay, Wall } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import { roomIdFromFaces } from '../topology/room-ids'
import { deriveRooms, ROOM_ID_PREFIX, roomKey } from '../topology/rooms'
import {
  deriveFurnitureNode,
  deriveRoomNodesForFloor,
  deriveSceneGraph,
  deriveUnderlayNode,
  deriveUnderlayNodesForFloor,
  deriveWallNode,
  type FurnitureSceneNode,
  type UnderlaySceneNode,
  type WallSceneNode,
} from './scene-graph'
import { linePath, wallPath } from '../geometry/wall-path'
import { sceneNode } from './scene-node-test-support'

function projectWithFloors(): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  project.floors = [
    createFloor('Ground', { id: 'g', elevation: 0 }),
    createFloor('Upper', { id: 'u', elevation: 2800 }),
  ]
  return project
}

describe('deriveSceneGraph', () => {
  it('derives a stable node per floor', () => {
    const graph = deriveSceneGraph(projectWithFloors())

    expect(graph.nodes.map((node) => node.id)).toEqual(['floor:g', 'floor:u'])
    expect(graph.nodes.map((node) => node.kind)).toEqual(['floor', 'floor'])
    expect(graph.nodes.map((node) => node.name)).toEqual(['Ground', 'Upper'])
  })

  it('is a pure projection: equal input yields equal output', () => {
    const project = projectWithFloors()

    expect(deriveSceneGraph(project)).toEqual(deriveSceneGraph(project))
  })

  it('carries the site grade elevation onto the scene graph', () => {
    const project = projectWithFloors()
    project.site = { gradeElevation: -600 }

    expect(deriveSceneGraph(project).gradeElevation).toBe(-600)
  })

  it('defaults the scene-graph grade to the datum when no site grade is set', () => {
    const project = projectWithFloors()

    expect(deriveSceneGraph(project).gradeElevation).toBe(DEFAULT_GRADE_ELEVATION_MM)
  })
})

describe('deriveSceneGraph stairs', () => {
  it('projects each stair into a stair node on its lower floor, recording the upper floor as its well', () => {
    const project = createEmptyProject({
      name: 'House',
      units: 'metric',
      period: 'victorian',
      appVersion: '0.1.0',
    })
    project.floors = [createFloor('Ground', { id: 'f1' }), createFloor('Upper', { id: 'f2' })]
    project.stairs = [createStair({ id: 's1', connection: { fromFloorId: 'f1', toFloorId: 'f2' } })]

    const graph = deriveSceneGraph(project)

    expect(graph.stairs).toHaveLength(1)
    expect(graph.stairs[0]).toMatchObject({
      kind: 'stair',
      floorId: 'f1',
      wellFloorId: 'f2',
      runType: 'straight',
    })
  })
})

describe('deriveSceneGraph walls', () => {
  it('derives a namespaced wall node per wall, carrying its floor id and geometry', () => {
    const wall = createWall({ x: 0, y: 0 }, { x: 1000, y: 0 }, { id: 'w1' })
    const project = createEmptyProject({
      name: 'House',
      units: 'metric',
      period: 'victorian',
      appVersion: '0.1.0',
    })
    project.floors = [createFloor('Ground', { id: 'g', elevation: 0, walls: [wall] })]

    const graph = deriveSceneGraph(project)

    expect(graph.walls).toHaveLength(1)
    expect(graph.walls[0]).toEqual(
      sceneNode<WallSceneNode>({
        id: 'wall:w1',
        kind: 'wall',
        floorId: 'g',
        path: linePath({ x: 0, y: 0 }, { x: 1000, y: 0 }),
        thickness: wall.thickness,
        height: DEFAULT_CEILING_HEIGHT_MM,
      }),
    )
  })

  it('namespaces the wall node id under its source wall', () => {
    const floor = createFloor('Ground', { id: 'g' })
    const node = deriveWallNode(floor, createWall({ x: 0, y: 0 }, { x: 1, y: 1 }, { id: 'w9' }))

    expect(node.id).toBe('wall:w9')
    expect(node.floorId).toBe('g')
  })

  it('carries the wall path in place of separate end points on the derived node', () => {
    const wall = createWall({ x: 100, y: 200 }, { x: 3100, y: 4200 }, { id: 'w1' })

    const node = deriveWallNode(createFloor('Ground', { id: 'g' }), wall)

    expect(node.path).toStrictEqual(wallPath(wall))
    expect(node).not.toHaveProperty('start')
    expect(node).not.toHaveProperty('end')
  })

  it('carries the wall construction profile id onto the derived node', () => {
    const floor = { id: 'f1', name: 'G', defaultCeilingHeight: 2400 } as Floor
    const wall = {
      id: 'w1',
      start: { x: 0, y: 0 },
      end: { x: 1000, y: 0 },
      thickness: 120,
      constructionProfile: 'solid-masonry-brick',
    } as Wall
    expect(deriveWallNode(floor, wall).constructionProfile).toBe('solid-masonry-brick')
  })

  it('omits constructionProfile on the node when the wall has none', () => {
    const floor = { id: 'f1', name: 'G', defaultCeilingHeight: 2400 } as Floor
    const wall = { id: 'w1', start: { x: 0, y: 0 }, end: { x: 1000, y: 0 }, thickness: 120 } as Wall
    expect('constructionProfile' in deriveWallNode(floor, wall)).toBe(false)
  })
})

describe('deriveSceneGraph rooms', () => {
  it('projects each room a floor encloses into a room node carrying its polygon and area', () => {
    const floor = createFloor('Ground', {
      id: 'g',
      walls: [
        createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }),
        createWall({ x: 4000, y: 0 }, { x: 4000, y: 3000 }),
        createWall({ x: 4000, y: 3000 }, { x: 0, y: 3000 }),
        createWall({ x: 0, y: 3000 }, { x: 0, y: 0 }),
      ],
    })
    const project = createEmptyProject({
      name: 'House',
      units: 'metric',
      period: 'victorian',
      appVersion: '0.1.0',
    })
    project.floors = [floor]

    const graph = deriveSceneGraph(project)

    expect(graph.rooms).toHaveLength(1)
    const room = graph.rooms[0]
    if (room === undefined) {
      throw new Error('expected one room node')
    }
    expect(room).toMatchObject({
      kind: 'room',
      floorId: floor.id,
      area: (4000 - DEFAULT_WALL_THICKNESS_MM) * (3000 - DEFAULT_WALL_THICKNESS_MM),
    })
    expect(room.polygon).toHaveLength(4)
  })

  it('gives the room node the id of its faces and an element naming that id without the room prefix', () => {
    const floor = oneRoomFloor()
    const [planRoom] = deriveFloorPlanGeometry(floor).rooms
    const project = createEmptyProject({
      name: 'House',
      units: 'metric',
      period: 'victorian',
      appVersion: '0.1.0',
    })
    project.floors = [floor]

    const [node] = deriveSceneGraph(project).rooms

    const expectedId = roomIdFromFaces(planRoom!.faces)
    expect(node?.id).toBe(expectedId)
    expect(node?.element).toEqual({ kind: 'room', id: expectedId.slice(ROOM_ID_PREFIX.length) })
  })
})

const ROOM_WIDTH = 4000
const ROOM_HEIGHT = 3000
const CUSTOM_WIDTH = 2000
const CUSTOM_HEIGHT = 5000
const CUSTOM_AREA = CUSTOM_WIDTH * CUSTOM_HEIGHT
function oneRoomFloor(): Floor {
  return createFloor('Ground', {
    id: 'g',
    walls: [
      createWall({ x: 0, y: 0 }, { x: ROOM_WIDTH, y: 0 }),
      createWall({ x: ROOM_WIDTH, y: 0 }, { x: ROOM_WIDTH, y: ROOM_HEIGHT }),
      createWall({ x: ROOM_WIDTH, y: ROOM_HEIGHT }, { x: 0, y: ROOM_HEIGHT }),
      createWall({ x: 0, y: ROOM_HEIGHT }, { x: 0, y: 0 }),
    ],
  })
}

const RECORD_ROOM_ID = 'room:record:room-record'

function recordsFor(floor: Floor, override: RoomOverride): RoomRecord[] {
  return [
    {
      id: 'room-record',
      floorId: floor.id,
      boundary: floor.walls.map((wall) => ({ wallId: wall.id })),
      ...override,
    },
  ]
}

function soleRoomNode(floor: Floor, override?: RoomOverride) {
  const nodes = deriveRoomNodesForFloor(
    floor,
    override === undefined ? undefined : recordsFor(floor, override),
  )
  const node = nodes[0]
  if (node === undefined) {
    throw new Error('expected one room node')
  }
  return node
}

describe('deriveRoomNodesForFloor with overrides', () => {
  it('matches the slice-1 derivation and carries no name when given no overrides', () => {
    const floor = oneRoomFloor()

    const node = soleRoomNode(floor)

    expect(node).toMatchObject({
      kind: 'room',
      floorId: floor.id,
      area: (ROOM_WIDTH - DEFAULT_WALL_THICKNESS_MM) * (ROOM_HEIGHT - DEFAULT_WALL_THICKNESS_MM),
    })
    expect(node.polygon).toHaveLength(4)
    expect(node.name).toBeUndefined()
  })

  it('copies the clear (thickness-aware) polygon onto the room node', () => {
    const floor = oneRoomFloor()
    const inset = DEFAULT_WALL_THICKNESS_MM / 2

    const node = soleRoomNode(floor)

    expect(node.clearPolygon).toHaveLength(4)
    for (const corner of [
      { x: inset, y: inset },
      { x: ROOM_WIDTH - inset, y: inset },
      { x: ROOM_WIDTH - inset, y: ROOM_HEIGHT - inset },
      { x: inset, y: ROOM_HEIGHT - inset },
    ]) {
      expect(node.clearPolygon).toContainEqual(corner)
    }
  })

  it('copies the outer (gross) polygon onto the room node', () => {
    const floor = oneRoomFloor()
    // The exact outset geometry is asserted in the topology tests; here the node
    // need only carry the derived room's own outer boundary.
    const [room] = deriveRooms(floor.walls)

    expect(soleRoomNode(floor).outerPolygon).toEqual(room?.outerPolygon)
  })

  it('keys correctly: the override key matches the derived room id', () => {
    const floor = oneRoomFloor()

    expect(roomKey({ wallIds: floor.walls.map((wall) => wall.id) })).toBeDefined()
    expect(soleRoomNode(floor).id).toBe(deriveRooms(floor.walls)[0]?.id)
  })

  it('sets the room node name from a name override, leaving polygon and area unchanged', () => {
    const floor = oneRoomFloor()
    const baseline = soleRoomNode(floor)

    const node = soleRoomNode(floor, { name: 'Parlor' })

    expect(node.name).toBe('Parlor')
    expect(node.id).toBe(RECORD_ROOM_ID)
    expect(node.polygon).toEqual(baseline.polygon)
    expect(node.area).toBe(baseline.area)
  })

  it('replaces the polygon and recomputes the area from a custom-polygon override', () => {
    const floor = oneRoomFloor()
    const customPolygon = [
      { x: 0, y: 0 },
      { x: CUSTOM_WIDTH, y: 0 },
      { x: CUSTOM_WIDTH, y: CUSTOM_HEIGHT },
      { x: 0, y: CUSTOM_HEIGHT },
    ]

    const node = soleRoomNode(floor, { customPolygon })

    expect(node.id).toBe(RECORD_ROOM_ID)
    expect(node.polygon).toEqual(customPolygon)
    expect(node.area).toBe(CUSTOM_AREA)
    expect(node.area).toBeGreaterThanOrEqual(0)
  })
})

const UNDERLAY_IMAGE: AssetReference = { scope: 'project', contentHash: 'deadbeef' }
const UNDERLAY_WIDTH = 1024
const UNDERLAY_HEIGHT = 768

function underlayWithId(id: string): Underlay {
  return {
    ...createUnderlay({ image: UNDERLAY_IMAGE, width: UNDERLAY_WIDTH, height: UNDERLAY_HEIGHT }),
    id,
  }
}

function floorWithUnderlay(underlay: Underlay): Floor {
  return { ...createFloor('Ground', { id: 'g' }), underlays: [underlay] }
}

describe('deriveUnderlayNode', () => {
  it('namespaces the underlay node id under its source underlay and carries the floor id', () => {
    const underlay = underlayWithId('u1')
    const floor = createFloor('Ground', { id: 'g' })

    const node = deriveUnderlayNode(floor, underlay)

    expect(node.id).toBe('underlay:u1')
    expect(node.floorId).toBe('g')
  })

  it('projects the underlay into a node copying its source, dimensions, placement, and display fields', () => {
    const underlay = underlayWithId('u1')
    const floor = createFloor('Ground', { id: 'g' })

    const node = deriveUnderlayNode(floor, underlay)

    expect(node).toEqual(
      sceneNode<UnderlaySceneNode>({
        id: 'underlay:u1',
        kind: 'underlay',
        floorId: 'g',
        source: underlay.source,
        width: underlay.width,
        height: underlay.height,
        placement: underlay.placement,
        opacity: underlay.opacity,
        visible: underlay.visible,
      }),
    )
  })

  it('derives one node per underlay on a floor, each tagged with that floor id', () => {
    const floor = { ...createFloor('Ground', { id: 'g' }), underlays: [underlayWithId('u1')] }

    const nodes = deriveUnderlayNodesForFloor(floor)

    expect(nodes).toHaveLength(1)
    expect(nodes.map((node) => node.id)).toEqual(['underlay:u1'])
    expect(nodes.map((node) => node.floorId)).toEqual(['g'])
  })
})

describe('deriveSceneGraph underlays', () => {
  it('flat-maps each floor underlay into graph.underlays, tagged with its floor id', () => {
    const project = createEmptyProject({
      name: 'House',
      units: 'metric',
      period: 'victorian',
      appVersion: '0.1.0',
    })
    project.floors = [floorWithUnderlay(underlayWithId('u1'))]

    const graph = deriveSceneGraph(project)

    expect(graph.underlays).toHaveLength(1)
    expect(graph.underlays[0]).toEqual(
      sceneNode<UnderlaySceneNode>({
        id: 'underlay:u1',
        kind: 'underlay',
        floorId: 'g',
        source: { kind: 'raster', image: UNDERLAY_IMAGE },
        width: UNDERLAY_WIDTH,
        height: UNDERLAY_HEIGHT,
        placement: project.floors[0]!.underlays[0]!.placement,
        opacity: 1,
        visible: true,
      }),
    )
  })

  it('yields an empty underlays array and unchanged wall/room derivation when no floor has an underlay', () => {
    const wall = createWall({ x: 0, y: 0 }, { x: 1000, y: 0 }, { id: 'w1' })
    const project = createEmptyProject({
      name: 'House',
      units: 'metric',
      period: 'victorian',
      appVersion: '0.1.0',
    })
    project.floors = [createFloor('Ground', { id: 'g', elevation: 0, walls: [wall] })]

    const graph = deriveSceneGraph(project)

    expect(graph.underlays).toEqual([])
    expect(graph.walls).toHaveLength(1)
    expect(graph.walls[0]).toMatchObject({ id: 'wall:w1', kind: 'wall', floorId: 'g' })
  })
})

const FURNITURE_IMAGE: AssetReference = { scope: 'project', contentHash: 'sofac0de' }

describe('deriveSceneGraph furniture', () => {
  it('projects each placed furniture instance into a namespaced furniture node carrying its floor id, footprint corners, elevation, and height', () => {
    const instance = createFurnitureInstance({
      id: 'sofa-1',
      assetRef: FURNITURE_IMAGE,
      position: { x: 1500, y: 900 },
      footprint: { width: 2000, depth: 900 },
      rotation: 30,
      elevationZ: 50,
      height: 800,
    })
    const floor: Floor = { ...createFloor('Ground', { id: 'g' }), furniture: [instance] }
    const project = createEmptyProject({
      name: 'House',
      units: 'metric',
      period: 'victorian',
      appVersion: '0.1.0',
    })
    project.floors = [floor]

    const graph = deriveSceneGraph(project)

    expect(graph.furniture).toHaveLength(1)
    expect(graph.furniture[0]).toEqual(
      sceneNode<FurnitureSceneNode>({
        id: FURNITURE_NODE_PREFIX + instance.id,
        kind: 'furniture',
        assetRef: instance.assetRef,
        floorId: 'g',
        footprintCorners: furnitureFootprintCorners(
          instance.position,
          instance.rotation,
          instance.footprint,
        ),
        elevationZ: instance.elevationZ,
        height: instance.height,
      }),
    )
  })
})

describe('deriveFurnitureNode name', () => {
  it("carries the instance's optional name onto the derived node, and derives no name when the instance has none", () => {
    const namedInstance = createFurnitureInstance({
      id: 'sofa-1',
      assetRef: FURNITURE_IMAGE,
      position: { x: 1500, y: 900 },
      footprint: { width: 2000, depth: 900 },
      name: 'Reading Nook Sofa',
    })
    const namelessInstance = createFurnitureInstance({
      id: 'sofa-2',
      assetRef: FURNITURE_IMAGE,
      position: { x: 1500, y: 900 },
      footprint: { width: 2000, depth: 900 },
    })
    const floor = createFloor('Ground', { id: 'g' })

    expect(deriveFurnitureNode(floor, namedInstance)).toMatchObject({ name: 'Reading Nook Sofa' })
    expect(deriveFurnitureNode(floor, namelessInstance)).not.toHaveProperty('name')
  })
})

describe('deriveFurnitureNode fit', () => {
  const floor = createFloor('Ground', { id: 'g' })
  const placed = {
    id: 'sofa-1',
    assetRef: FURNITURE_IMAGE,
    position: { x: 1500, y: 900 },
    footprint: { width: 2000, depth: 900 },
  }

  it('carries the fit of a stretched piece onto its furniture node', () => {
    const stretched = createFurnitureInstance({ ...placed, fit: 'stretch' })

    expect(deriveFurnitureNode(floor, stretched)).toMatchObject({ fit: 'stretch' })
  })

  it('leaves the fit key off the node of a piece with no stored fit', () => {
    const plain = createFurnitureInstance(placed)

    expect('fit' in deriveFurnitureNode(floor, plain)).toBe(false)
  })
})
