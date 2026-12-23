// Guards the key under which the renderer library shares GPU pipelines on WebGPU. A pipeline holds
// the depth bias of the material it was built for, so two materials that differ only in their
// polygon offset must not share one. Otherwise the floor slab can draw with the bias of a wall, or
// a wall with that of the slab, whichever was built first, and the depth bias ladder (ADR-0133)
// does not hold. The test takes the backend from the build that the application loads
// (three/webgpu), so it also guards the patch of that build. Its declared types do not list the
// key function, so the test types the parts it uses. See ADR-0217.
import * as THREE from 'three'
import { WebGPUBackend as WebGPUBackendClass } from 'three/webgpu'
import { describe, expect, it } from 'vitest'

import {
  groundPlaneDepthBiasParameters,
  slabTopDepthBiasParameters,
} from '../materials/role-appearance'

interface PlainRenderObject {
  object: THREE.Mesh
  material: THREE.Material
  context: { textures: { format: number; type: number; colorSpace: string }[]; sampleCount: number }
  getGeometryCacheKey: () => string
  clippingContextCacheKey: string
}

interface Backend {
  getRenderCacheKey: (renderObject: PlainRenderObject) => string
}

const WebGPUBackend = WebGPUBackendClass as unknown as new () => Backend

// The key of a mesh that differs from the others of this test in its material alone.
function pipelineKeyOf(parameters: THREE.MeshStandardMaterialParameters): string {
  const material = new THREE.MeshStandardMaterial(parameters)
  const target = {
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    colorSpace: THREE.NoColorSpace,
  }
  return new WebGPUBackend().getRenderCacheKey({
    object: new THREE.Mesh(new THREE.BufferGeometry(), material),
    material,
    context: { textures: [target], sampleCount: 4 },
    getGeometryCacheKey: () => 'the same geometry layout',
    clippingContextCacheKey: '',
  })
}

describe('sharing GPU pipelines between materials with a depth bias', () => {
  it('keeps the pipeline of the floor slab apart from that of a wall without a bias', () => {
    expect(pipelineKeyOf(slabTopDepthBiasParameters())).not.toBe(pipelineKeyOf({}))
  })

  it('keeps the pipeline of the ground apart from that of the floor slab', () => {
    expect(pipelineKeyOf(groundPlaneDepthBiasParameters())).not.toBe(
      pipelineKeyOf(slabTopDepthBiasParameters()),
    )
  })

  it('shares one pipeline between two materials with the same bias', () => {
    expect(pipelineKeyOf({ ...slabTopDepthBiasParameters(), color: 'red' })).toBe(
      pipelineKeyOf(slabTopDepthBiasParameters()),
    )
  })
})
