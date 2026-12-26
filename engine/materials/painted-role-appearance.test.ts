import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import type { SurfaceRef } from '../../core'
import { FINISH_KINDS, type FinishKind } from './finish-kinds-test-support'
import type { SurfaceRole } from './material-provider'
import { PhysicalMaterialProvider } from './physical-material-provider'

const WALL_REF: SurfaceRef = { kind: 'wall-face', wallId: 'w1', side: 'left' }
const FLOOR_REF: SurfaceRef = { kind: 'floor', floorId: 'f1' }
const ROOF_REF: SurfaceRef = { kind: 'roof-plane', roofId: 'roof-1' }

type RoleOnSurface = [SurfaceRole, SurfaceRef]

const TWO_SIDED: RoleOnSurface[] = [
  ['roofing', ROOF_REF],
  ['leaf', WALL_REF],
]
const DEPTH_ROLES: RoleOnSurface[] = [
  ['reveal', WALL_REF],
  ['slabBase', FLOOR_REF],
  ['top', FLOOR_REF],
]

const finished = (kind: FinishKind, role: SurfaceRole, ref: SurfaceRef) =>
  new PhysicalMaterialProvider(kind.on(ref)).material(role, ref) as THREE.MeshStandardMaterial

const unfinished = (role: SurfaceRole) => new PhysicalMaterialProvider({}).material(role)

const blendingOf = ({ transparent, opacity, depthWrite }: THREE.Material) => ({
  transparent,
  opacity,
  depthWrite,
})

const depthBiasOf = (material: THREE.Material) => ({
  polygonOffset: material.polygonOffset,
  factor: material.polygonOffsetFactor,
  units: material.polygonOffsetUnits,
})

describe.each(FINISH_KINDS)('a surface with $name', (kind) => {
  it.each(TWO_SIDED)('shows both sides of %s, as it does unfinished', (role, ref) => {
    expect(unfinished(role).side).toBe(THREE.DoubleSide)
    expect(finished(kind, role, ref).side).toBe(THREE.DoubleSide)
  })

  it('keeps an exterior face front-sided', () => {
    expect(finished(kind, 'exteriorFace', WALL_REF).side).toBe(THREE.FrontSide)
  })

  it('keeps the blending of the glass role', () => {
    const material = finished(kind, 'glass', WALL_REF)

    expect(blendingOf(material)).toEqual(blendingOf(unfinished('glass')))
  })

  it.each(DEPTH_ROLES)('keeps the depth bias of the %s role', (role, ref) => {
    expect(depthBiasOf(finished(kind, role, ref))).toEqual(depthBiasOf(unfinished(role)))
  })

  it.each([...TWO_SIDED, ['reveal', WALL_REF] as RoleOnSurface])(
    'draws %s in the color of the finish, not of the role, and names it after the role',
    (role, ref) => {
      const material = finished(kind, role, ref)

      expect(material.color.getHex()).toBe(kind.color.getHex())
      expect(material.name).toBe(role)
    },
  )
})
