import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'

import {
  deriveFloorPlanGeometry,
  deriveSceneGraph,
  linePath,
  outdoorFaces,
  type ElementSceneNode,
  type Floor,
  type OpeningSceneNode,
  type Wall,
  type WallSceneNode,
} from '../../core'
import {
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
} from '../../core/bay/bay-house-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { paintOn, STORY, trianglesOf } from '../scene/outdoor-wall-faces-test-support'
import { materialNameOf, RecordingProvider } from '../scene/recording-provider-test-support'
import { buildWalls } from '../scene/wall-builder'
import { buildFloorWallGraph, groupOpeningsByHostWall } from '../scene/wall-scene-helpers'
import { centeredOpening, horizontalWall, meshesOf } from '../scene/wall-test-support'
import { readPositions } from '../testing'
import type { FloorBuildContext } from './element-builder'
import { floorContext, nodesOfKinds } from './element-builder-test-support'
import { wallBuilder } from './wall-element-builder'

const SECOND_WALL_Y = 3000
const WALL_LENGTH = 4000

function secondWall(): WallSceneNode {
  return horizontalWall({
    id: 'wall:w2',
    path: linePath({ x: 0, y: SECOND_WALL_Y }, { x: WALL_LENGTH, y: SECOND_WALL_Y }),
  })
}

function floorWalls(): [WallSceneNode, WallSceneNode] {
  return [horizontalWall(), secondWall()]
}

/** Level roofing over the whole length of the second wall. */
function roofingAt(height: number): NonNullable<WallSceneNode['topCut']> {
  const [south, north] = [SECOND_WALL_Y - 100, SECOND_WALL_Y + 100]
  return [
    [
      { x: 0, y: south, height },
      { x: WALL_LENGTH, y: south, height },
      { x: WALL_LENGTH, y: north, height },
      { x: 0, y: north, height },
    ],
  ]
}

function contextWith(
  openings: readonly ElementSceneNode[],
  materials: NeutralMaterialProvider,
  edgeOverlay = false,
) {
  return floorContext(materials, { opening: openings }, edgeOverlay)
}

function referenceMeshes(
  walls: WallSceneNode[],
  openings: OpeningSceneNode[],
  materials: NeutralMaterialProvider,
): THREE.Mesh[] {
  return meshesOf(
    buildWalls({
      graph: buildFloorWallGraph(walls),
      walls,
      openingsByWall: groupOpeningsByHostWall(openings),
      materials,
    }),
  )
}

function positionsOf(mesh: THREE.Mesh): number[] {
  return readPositions(mesh.geometry).flatMap((point) => [point.x, point.y, point.z])
}

function firstMesh(meshes: readonly THREE.Mesh[]): THREE.Mesh {
  const [mesh] = meshes
  if (mesh === undefined) throw new Error('expected a wall mesh')
  return mesh
}

function wallOfMesh(walls: readonly WallSceneNode[], mesh: THREE.Mesh): WallSceneNode {
  const wall = walls.find((candidate) => candidate.id === mesh.userData.entityId)
  if (wall === undefined) throw new Error('expected the mesh to carry the id of a wall')
  return wall
}

describe('wallBuilder', () => {
  it('has the wall kind', () => {
    expect(wallBuilder.kind).toBe('wall')
  })

  it('groups the meshes buildWalls gives for the same walls and openings', () => {
    const materials = new NeutralMaterialProvider()
    const openings = [centeredOpening()]

    const built = wallBuilder.reconcile(floorWalls(), contextWith(openings, materials), undefined)
    const reference = referenceMeshes(floorWalls(), openings, materials)

    const meshes = meshesOf(built.group)
    expect(meshes).toHaveLength(reference.length)
    expect(meshes.length).toBeGreaterThan(1)
    meshes.forEach((mesh, index) => {
      const expected = reference[index] as THREE.Mesh
      expect(positionsOf(mesh)).toEqual(positionsOf(expected))
      expect(mesh.userData.entityId).toBe(expected.userData.entityId)
    })
  })

  it('takes the openings from the nodes of the opening kind in the context', () => {
    const materials = new NeutralMaterialProvider()
    const opening = centeredOpening()
    const nodesOf = vi.fn(nodesOfKinds({ opening: [opening] }))
    const context = {
      ...contextWith([], materials),
      nodesOf: nodesOf as FloorBuildContext['nodesOf'],
    }

    const cut = firstMesh(
      meshesOf(wallBuilder.reconcile([horizontalWall()], context, undefined).group),
    )
    const solid = firstMesh(
      meshesOf(
        wallBuilder.reconcile([horizontalWall()], contextWith([], materials), undefined).group,
      ),
    )

    const expected = firstMesh(referenceMeshes([horizontalWall()], [opening], materials))
    expect(nodesOf).toHaveBeenCalledWith('opening')
    expect(positionsOf(cut)).toEqual(positionsOf(expected))
    expect(positionsOf(cut)).not.toEqual(positionsOf(solid))
  })

  it('marks each wall mesh with the element reference of its wall', () => {
    const walls = floorWalls()

    const group = wallBuilder.reconcile(
      walls,
      contextWith([], new NeutralMaterialProvider()),
      undefined,
    ).group

    const meshes = meshesOf(group)
    expect(meshes).toHaveLength(walls.length)
    for (const mesh of meshes) {
      const wall = wallOfMesh(walls, mesh)
      expect(mesh.userData.element).toEqual(wall.element)
      expect(mesh.userData.element.kind).toBe('wall')
    }
  })

  it('returns the previous build when the walls and their hosted openings are the same nodes', () => {
    const materials = new NeutralMaterialProvider()
    const walls = floorWalls()
    const opening = centeredOpening()
    const previous = wallBuilder.reconcile(walls, contextWith([opening], materials), undefined)

    const next = wallBuilder.reconcile([...walls], contextWith([opening], materials), previous)

    expect(next).toBe(previous)
  })

  it('rebuilds the whole group and retires the old one when an opening node is a new object', () => {
    const materials = new NeutralMaterialProvider()
    const walls = floorWalls()
    const opening = centeredOpening()
    const previous = wallBuilder.reconcile(walls, contextWith([opening], materials), undefined)

    const next = wallBuilder.reconcile(walls, contextWith([{ ...opening }], materials), previous)

    expect(next.group).not.toBe(previous.group)
    expect(next.retired).toContain(previous.group)
  })

  it('rebuilds the whole group and retires the old one under new materials', () => {
    const walls = floorWalls()
    const previous = wallBuilder.reconcile(
      walls,
      contextWith([], new NeutralMaterialProvider()),
      undefined,
    )

    const next = wallBuilder.reconcile(
      walls,
      contextWith([], new NeutralMaterialProvider()),
      previous,
    )

    expect(next.group).not.toBe(previous.group)
    expect(next.retired).toContain(previous.group)
  })

  it('has a top of 0 and applies neither an edge overlay nor a shadow flag', () => {
    const context = contextWith([centeredOpening()], new NeutralMaterialProvider(), true)

    const build = wallBuilder.reconcile(floorWalls(), context, undefined)

    const objects: THREE.Object3D[] = []
    build.group.traverse((object) => objects.push(object))
    expect(build.top).toBe(0)
    expect(objects.some((object) => object instanceof THREE.LineSegments)).toBe(false)
    expect(meshesOf(build.group).every((mesh) => !mesh.castShadow && !mesh.receiveShadow)).toBe(
      true,
    )
  })
})

describe('wallBuilder and a changed wall node', () => {
  it('returns the previous build when only the roofs over the stones of a wall differ', () => {
    const materials = new NeutralMaterialProvider()
    const [first, second] = floorWalls()
    const under = (height: number) => ({ ...second, roofBelowTop: [roofingAt(height)] })
    const plain = wallBuilder.reconcile([first, second], contextWith([], materials), undefined)

    const lowered = wallBuilder.reconcile([first, under(2300)], contextWith([], materials), plain)
    const lower = wallBuilder.reconcile([first, under(2200)], contextWith([], materials), lowered)

    expect(lowered).toBe(plain)
    expect(lower).toBe(plain)
  })

  it.each<[string, Partial<WallSceneNode>]>([
    ['is thicker', { thickness: 300 }],
    ['gets a cut top', { topCut: roofingAt(2200) }],
  ])('rebuilds the whole group and retires the old one when a wall %s', (_name, change) => {
    const materials = new NeutralMaterialProvider()
    const [first, second] = floorWalls()
    const previous = wallBuilder.reconcile([first, second], contextWith([], materials), undefined)

    const next = wallBuilder.reconcile(
      [first, { ...second, ...change }],
      contextWith([], materials),
      previous,
    )

    expect(next.group).not.toBe(previous.group)
    expect(next.retired).toContain(previous.group)
  })
})

function houseWith(changes: (wall: Wall) => Wall, ...added: Wall[]): Floor {
  return houseFloor([], { walls: [...houseWalls().map(changes), ...added] })
}

const asDrawn = (wall: Wall): Wall => wall

const westTurned = (wall: Wall): Wall =>
  wall.id === 'west' ? { ...wall, start: wall.end, end: wall.start } : wall

const westRenamed = (wall: Wall): Wall => (wall.id === 'west' ? { ...wall, id: 'far-west' } : wall)

const eastMovedOut = (wall: Wall): Wall => {
  const moved = (point: Wall['start']) => (point.x === 8000 ? { ...point, x: 9000 } : point)
  return { ...wall, start: moved(wall.start), end: moved(wall.end) }
}

/**
 * The house with a room against the south end of its east wall, which reaches `reachMm` along it.
 * A reach of 2000 and of 4000 give walls of the same lengths, so only the house face differs.
 */
function houseWithCornerRoom(reachMm: 2000 | 4000): Floor {
  const farSouth = { x: 10_000, y: 0 }
  const farNorth = { x: 10_000, y: 3000 }
  return houseWith(
    asDrawn,
    houseWall('room-south', { x: 8000, y: 0 }, farSouth),
    houseWall('room-east', farSouth, farNorth),
    houseWall('room-north', farNorth, { x: 8000, y: reachMm }),
  )
}

const HOUSE_WITH_GARDEN_WALL = houseWith(
  asDrawn,
  houseWall('garden', { x: 0, y: 9000 }, { x: 8000, y: 9000 }),
)

/** What tells the outdoor faces of two stories apart: their number, or else the fields. */
function differencesBetween(first: Floor, second: Floor): string[] {
  const [before, after] = [first, second].map((floor) =>
    outdoorFaces(deriveFloorPlanGeometry(floor)),
  )
  if (before!.length !== after!.length) return ['number of faces']
  const fields = before!.flatMap((face, index) =>
    (['wallId', 'side', 'fromMm', 'toMm'] as const).filter(
      (field) => face[field] !== after![index]![field],
    ),
  )
  return [...new Set(fields)]
}

const CHANGED_FACES: [string, Floor, Floor][] = [
  ['wallId', houseFloor(), houseWith(westRenamed)],
  ['side', houseFloor(), houseWith(westTurned)],
  ['fromMm', houseWithCornerRoom(2000), houseWithCornerRoom(4000)],
  ['toMm', houseFloor(), houseWith(eastMovedOut)],
  ['number of faces', houseFloor(), HOUSE_WITH_GARDEN_WALL],
  ['number of faces', HOUSE_WITH_GARDEN_WALL, houseFloor()],
]

const houseNodes = deriveSceneGraph(houseProject(houseFloor())).walls

/** The context of a story with a story cladding, over the plan geometry of `floor` if given. */
function cladContext(
  floor: Floor | undefined,
  materials: NeutralMaterialProvider | RecordingProvider,
): FloorBuildContext {
  const planGeometry = floor && deriveFloorPlanGeometry(floor)
  return { ...floorContext(materials), paint: paintOn(STORY), planGeometry }
}

describe('wallBuilder and the outdoor faces of a story', () => {
  it('returns the previous build when a new plan geometry gives the same faces', () => {
    const materials = new NeutralMaterialProvider()
    const previous = wallBuilder.reconcile(
      houseNodes,
      cladContext(houseFloor(), materials),
      undefined,
    )

    const next = wallBuilder.reconcile(houseNodes, cladContext(houseFloor(), materials), previous)

    expect(next).toBe(previous)
  })

  it.each(CHANGED_FACES)('rebuilds when the faces differ in %s', (difference, first, second) => {
    expect(differencesBetween(first, second)).toEqual([difference])
    const materials = new NeutralMaterialProvider()
    const previous = wallBuilder.reconcile(houseNodes, cladContext(first, materials), undefined)

    const next = wallBuilder.reconcile(houseNodes, cladContext(second, materials), previous)

    expect(next.group).not.toBe(previous.group)
    expect(next.retired).toContain(previous.group)
  })

  it('draws the whole sides when there is no plan geometry', () => {
    const context = cladContext(undefined, new RecordingProvider())

    const { group } = wallBuilder.reconcile(houseNodes, context, undefined)
    group.updateMatrixWorld(true)

    const names = new Set(trianglesOf(group).map(({ material }) => material))
    const southOutside = { kind: 'wall-face', wallId: 'south', side: 'right' } as const
    expect(names).toContain(materialNameOf('exteriorFace', southOutside))
    expect(names).not.toContain(materialNameOf('exteriorFace', STORY))
  })
})
