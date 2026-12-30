import * as THREE from 'three'

import type { SurfaceRef } from '../../core'
import type {
  MaterialProvider,
  SurfaceImagePlacement,
  SurfaceRole,
} from '../materials/material-provider'

import { COMPONENTS_PER_UV, COMPONENTS_PER_VERTEX } from './geometry-utils'

/** One surface drawn with one material: its role, world positions, and refs. */
export interface SingleSurface {
  role: SurfaceRole
  positions: number[]
  /** The surface whose material and image placement the mesh draws. */
  ref: SurfaceRef
  /** The surface a pick on the mesh resolves to, when it differs from the drawn `ref`. */
  pickRef?: SurfaceRef
  /** The texture coordinates for the positions, asked for only when the provider lays an image. */
  uvsFor: (placement: SurfaceImagePlacement) => ArrayLike<number>
}

/** How a surface is drawn and picked, apart from its shape. */
export type SurfaceLook = Pick<SingleSurface, 'role' | 'ref' | 'pickRef'>

/** A one-material mesh that carries the surface a pick resolves to in `userData.surface`. */
export function singleSurfaceMesh(surface: SingleSurface, materials: MaterialProvider): THREE.Mesh {
  const { role, positions, ref, pickRef, uvsFor } = surface
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, COMPONENTS_PER_VERTEX),
  )
  const placement = materials.placement?.(role, ref)
  if (placement !== undefined) {
    geometry.setAttribute(
      'uv',
      new THREE.Float32BufferAttribute(uvsFor(placement), COMPONENTS_PER_UV),
    )
  }
  geometry.computeVertexNormals()
  const mesh = new THREE.Mesh(geometry, materials.material(role, ref))
  mesh.userData.surface = pickRef ?? ref
  return mesh
}
