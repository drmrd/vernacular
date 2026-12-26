import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { planToWorld, type RoofPlaneNode, type SurfaceRef } from '../../core'
import { FINISH_KINDS } from '../materials/finish-kinds-test-support'
import { PhysicalMaterialProvider } from '../materials/physical-material-provider'
import type { SurfaceMaterialOptions } from '../materials/surface-material-provider'
import { pickScene } from './pick-scene'
import { buildRoofPlanes } from './roof-builder'
import { sampleGableRoofNode } from './roof-node-test-support'

/** In the attic: above the plate at 2700 mm and below the south plane, 3450 mm up at this spot. */
const ATTIC_SPOT = { x: 4000, y: 1500 }
const ATTIC_HEIGHT = 2800

const EXTENTS: { extent: string; refOf: (plane: RoofPlaneNode) => SurfaceRef }[] = [
  { extent: 'the whole roof', refOf: (plane) => plane.fallbackSurface },
  { extent: 'one plane', refOf: (plane) => plane.surface },
]

const southPlane = (): RoofPlaneNode => {
  const plane = sampleGableRoofNode().planes.find((candidate) => candidate.edgeId === 'south')
  if (plane === undefined) throw new Error('the sample gable roof has no south plane')
  return plane
}

const surfacePickedFromAttic = (options: SurfaceMaterialOptions): SurfaceRef | null => {
  const provider = new PhysicalMaterialProvider(options)
  const group = buildRoofPlanes(sampleGableRoofNode(), provider, options.paint)
  group.updateMatrixWorld(true)
  const { x, y, z } = planToWorld(ATTIC_SPOT, ATTIC_HEIGHT)
  const straightUp = new THREE.Raycaster(new THREE.Vector3(x, y, z), new THREE.Vector3(0, 1, 0))
  return pickScene(straightUp, group).surface
}

describe.each(FINISH_KINDS)('a roof finished with $name', (kind) => {
  it.each(EXTENTS)('on $extent is picked from inside the attic', ({ refOf }) => {
    const south = southPlane()
    expect(surfacePickedFromAttic({})).toEqual(south.surface)

    const picked = surfacePickedFromAttic(kind.on(refOf(south)))

    expect(picked).toEqual(south.surface)
  })
})
