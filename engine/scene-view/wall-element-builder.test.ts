import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'

import type { ElementSceneNode, OpeningSceneNode, WallSceneNode } from '../../core'
import { linePath } from '../../core'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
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

  it('rebuilds the whole group and retires the old one when a wall node is a new object', () => {
    const materials = new NeutralMaterialProvider()
    const [first, second] = floorWalls()
    const previous = wallBuilder.reconcile([first, second], contextWith([], materials), undefined)

    const next = wallBuilder.reconcile([first, { ...second }], contextWith([], materials), previous)

    expect(next.group).not.toBe(previous.group)
    expect(next.retired).toContain(previous.group)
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
