import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { deriveSceneGraph, floorStoryCover } from '../../core'
import type { Point, Roof, Wall } from '../../core'
import { createWall } from '../../core/model/factories'
import { sampleRoof } from '../../core/roof/roof-samples-test-support'
import { floorWithWalls, projectOf } from '../../core/scene/room-cut-test-support'
import { roofSceneNode } from '../../core/scene/roof-scene-node'
import { towards } from '../../core/topology/mixed-junction-test-support'
import { at } from '../../core/topology/partition-end-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { buildGableWalls } from './roof-gable-builder'
import { buildFloorWalls } from './wall-builder'
import { meshesOf } from './wall-test-support'

const HOUSE_MM = 6000
const MEET_WITHIN_MM = 1
const CORNER = at(0, 0)
const SOUTH_EAST = at(HOUSE_MM, 0)
const NORTH_EAST = at(HOUSE_MM, HOUSE_MM)
/** Where the gable wall over the 450 mm wall ends, and the one over the 114 mm wall. */
const THICK_ENDS = [at(0, 225), at(0, -225)]
const THIN_ENDS = [at(144.4, 225), at(305.6, 225)]

const partition = (end: Point, thickness = 114): Wall =>
  createWall(CORNER, end, { id: 'partition', thickness })

const INSIDE = { named: 'a partition inside', wall: partition(towards(20, 2000)) }
const OUTSIDE = { named: 'a partition outside', wall: partition(towards(180, 2000)) }
const BURIED = { named: 'a buried wall', wall: partition(towards(20, 40), 50) }
const TO_THE_EAST_WALL = {
  named: 'a partition to the east wall',
  wall: partition(at(HOUSE_MM, HOUSE_MM * Math.tan(Math.PI / 9))),
}

/** A triangular house with a 450 mm south wall and two 114 mm walls, and one wall more. */
const houseWith = (...extra: readonly Wall[]) =>
  floorWithWalls('g', 0, [
    createWall(CORNER, SOUTH_EAST, { id: 'south', thickness: 450 }),
    createWall(SOUTH_EAST, NORTH_EAST, { id: 'east', thickness: 114 }),
    createWall(NORTH_EAST, CORNER, { id: 'diagonal', thickness: 114 }),
    ...extra,
  ])

type House = ReturnType<typeof houseWith>

/** Gables over the south wall and the diagonal wall. */
const DRAWN_ROOF = sampleRoof(
  {},
  {
    outline: [
      { id: 'south', start: at(-305.6, -225), kind: 'gable' },
      { id: 'east', start: at(6057, -225), kind: 'eave' },
      { id: 'diagonal', start: at(6057, 6137.6), kind: 'gable' },
    ],
  },
)

function coverRoof(house: House): Roof {
  const cover = floorStoryCover(projectOf([house]), house.id)
  if (!('roofs' in cover)) throw new Error(`expected a roof, not ${cover.refusal}`)
  return cover.roofs[0]!
}

/** The cover roof with gables on its two long sides at the corner, the first and the third. */
function gabledCoverRoof(house: House): Roof {
  const roof = coverRoof(house)
  return {
    ...roof,
    outline: roof.outline.map((edge, index) =>
      index === 0 || index === 2 ? { ...edge, kind: 'gable' as const } : edge,
    ),
  }
}

/** The plan points of all vertices of the meshes; plan y maps to world -z. */
function planPoints(group: THREE.Group, keep: (mesh: THREE.Mesh) => boolean): Point[] {
  group.updateMatrixWorld(true)
  return meshesOf(group)
    .filter(keep)
    .flatMap((mesh) => {
      const positions = mesh.geometry.getAttribute('position')
      return Array.from({ length: positions.count }, (_, index) => {
        const vertex = new THREE.Vector3().fromBufferAttribute(positions, index)
        const { x, z } = vertex.applyMatrix4(mesh.matrixWorld)
        return at(x, -z)
      })
    })
}

/** The points of `wanted` that no point of `points` lies on. */
const missingFrom = (points: readonly Point[], wanted: readonly Point[]): Point[] =>
  wanted.filter((goal) =>
    points.every(({ x, y }) => Math.hypot(x - goal.x, y - goal.y) >= MEET_WITHIN_MM),
  )

const gablePoints = (house: House, roof: Roof): Point[] =>
  planPoints(
    buildGableWalls(roofSceneNode(roof, house), new NeutralMaterialProvider(), undefined),
    () => true,
  )

function wallPoints(house: House, wallId: string): Point[] {
  const { walls } = deriveSceneGraph(projectOf([house]))
  const materials = new NeutralMaterialProvider()
  const group = buildFloorWalls({ walls, openings: [], materials })
  return planPoints(group, (mesh) => mesh.userData.entityId === `wall:${wallId}`)
}

describe('gable walls drawn by hand over a sharp corner with one wall more', () => {
  it.each([INSIDE, TO_THE_EAST_WALL, OUTSIDE, BURIED])(
    'end where the walls below end, beside $named',
    ({ wall }) => {
      const house = houseWith(wall)
      const gables = gablePoints(house, DRAWN_ROOF)

      expect(missingFrom(gables, [...THICK_ENDS, ...THIN_ENDS])).toEqual([])
      expect(missingFrom(wallPoints(house, 'south'), THICK_ENDS)).toEqual([])
      expect(missingFrom(wallPoints(house, 'diagonal'), THIN_ENDS)).toEqual([])
    },
  )
})

describe('the roof that covers the story of such a house', () => {
  const outlineOf = (roof: Roof) => roof.outline.map(({ start, kind }) => ({ start, kind }))

  it.each([INSIDE, OUTSIDE, BURIED])(
    'keeps its outline and its gable end over the thick wall, beside $named',
    ({ wall }) => {
      const house = houseWith(wall)
      const gables = gablePoints(house, gabledCoverRoof(house))

      expect(outlineOf(coverRoof(house))).toEqual(outlineOf(coverRoof(houseWith())))
      expect(missingFrom(gables, THICK_ENDS)).toEqual([])
      expect(missingFrom(wallPoints(house, 'south'), THICK_ENDS)).toEqual([])
    },
  )
})
