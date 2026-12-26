import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import type { WallSceneNode } from '../../core'
import { wallPath } from '../../core/geometry/wall-path'
import { armWalls } from '../../core/topology/mixed-junction-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { buildFloorWalls } from './wall-builder'
import { HEIGHT, horizontalWall, meshesOf } from './wall-test-support'

const ABOVE_THE_WALLS = HEIGHT + 1000

/** Two 300 mm walls in a corner at the origin, and a 114 mm wall that goes on past it. */
const walls: WallSceneNode[] = armWalls([
  [300, 0],
  [300, 90],
  [114, 180],
]).map((wall) =>
  horizontalWall({
    id: `wall:${wall.id}`,
    path: wallPath(wall),
    thickness: wall.thickness,
    height: HEIGHT,
  }),
)

const built = () =>
  buildFloorWalls({ walls, openings: [], materials: new NeutralMaterialProvider() })

describe('a thin wall past the corner of two thick walls, in the 3D view', () => {
  it('has no junction fill', () => {
    const fills = meshesOf(built()).filter((mesh) => mesh.userData.junctionKey !== undefined)

    expect(fills).toEqual([])
  })

  it('has a wall top over the corner of the thick walls', () => {
    const group = built()
    group.updateMatrixWorld(true)
    // Plan y maps to world -z, so the plan point (0, -100) lies at z = 100.
    const down = new THREE.Raycaster(
      new THREE.Vector3(0, ABOVE_THE_WALLS, 100),
      new THREE.Vector3(0, -1, 0),
    )

    const [hit] = down.intersectObject(group, true)

    expect(hit?.point.y).toBeCloseTo(HEIGHT, 0)
  })
})
