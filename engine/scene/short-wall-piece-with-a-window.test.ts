import type * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import type { Wall } from '../../core'
import { wallPath } from '../../core/geometry/wall-path'
import { dot, leftNormal, subtract, unit } from '../../core/geometry/vector'
import { at, wallOf } from '../../core/topology/partition-end-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { readPositions } from '../testing'
import { buildFloorWalls } from './wall-builder'
import { centeredOpening, HEIGHT, horizontalWall, meshesOf } from './wall-test-support'

const THICK = 300
const WITHIN_MM = 0.5

/** Partitions from opposite sides leave a 20 mm piece of the 300 mm wall between them. */
const WALLS = [
  wallOf('through', [at(-3000, 0), at(3000, 0)], THICK),
  wallOf('north', [at(0, 3000), at(0, -50)]),
  wallOf('south', [at(20, -3000), at(20, 50)]),
]

const builtWithAWindow = (): THREE.Group =>
  buildFloorWalls({
    walls: WALLS.map((wall) =>
      horizontalWall({
        id: `wall:${wall.id}`,
        path: wallPath(wall),
        thickness: wall.thickness,
        height: HEIGHT,
      }),
    ),
    openings: [
      centeredOpening({
        type: 'casement-window',
        hostWallId: 'through',
        center: at(600, 0),
        hostThickness: THICK,
        sillHeight: 900,
        height: 1200,
      }),
    ],
    materials: new NeutralMaterialProvider(),
  })

function isInBodyOf({ start, end, thickness }: Wall, point: { x: number; y: number }): boolean {
  const from = subtract(point, start)
  const along = dot(from, unit(subtract(end, start)))
  const across = dot(from, leftNormal(start, end))
  const length = Math.hypot(end.x - start.x, end.y - start.y)
  return (
    along > -WITHIN_MM && along < length + WITHIN_MM && Math.abs(across) < thickness / 2 + WITHIN_MM
  )
}

describe('the 3D walls of a floor with a window beside a very short wall piece', () => {
  it('have no vertex outside the bodies of the walls', () => {
    // Plan y maps to world -z.
    const points = meshesOf(builtWithAWindow()).flatMap((mesh) =>
      readPositions(mesh.geometry).map(({ x, z }) => at(x, -z)),
    )

    expect(points).not.toHaveLength(0)
    expect(points.filter((point) => !WALLS.some((wall) => isInBodyOf(wall, point)))).toEqual([])
  })
})
