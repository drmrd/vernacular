import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { builtinGutterLiners } from '../../core'
import { NeutralMaterialProvider } from './neutral-material-provider'
import { gutterLiningRole } from './role-appearance'
import type { SurfaceRole } from './material-provider'

interface RoofRoleExpectation {
  role: SurfaceRole
  color: number
  side: THREE.Side
}

const ROOF_ROLES: RoofRoleExpectation[] = [
  { role: 'roofing', color: 0x5f5a55, side: THREE.DoubleSide },
  { role: 'trim', color: 0xece8df, side: THREE.FrontSide },
  { role: 'masonry', color: 0x8f5a48, side: THREE.FrontSide },
]

function roofMaterial(role: SurfaceRole): THREE.MeshStandardMaterial {
  return new NeutralMaterialProvider().material(role) as THREE.MeshStandardMaterial
}

describe('NeutralMaterialProvider roof roles', () => {
  it.each(ROOF_ROLES)('gives the $role role its own color and name', ({ role, color }) => {
    const material = roofMaterial(role)

    expect(material).toBeInstanceOf(THREE.Material)
    expect(material.name).toBe(role)
    expect(material.color.getHex()).toBe(color)
  })

  it.each(ROOF_ROLES)('draws the $role role on the expected side', ({ role, side }) => {
    expect(roofMaterial(role).side).toBe(side)
  })

  it.each(ROOF_ROLES)('keeps the $role role opaque and unbiased in depth', ({ role }) => {
    const material = roofMaterial(role)

    expect(material.transparent).toBe(false)
    expect(material.polygonOffset).toBe(false)
  })

  it.each(ROOF_ROLES)('returns the same $role material for the same reference', ({ role }) => {
    const provider = new NeutralMaterialProvider()
    const ref = { kind: 'roof-trim', roofId: 'roof-1' } as const

    expect(provider.material(role, ref)).toBe(provider.material(role, ref))
    expect(provider.material(role)).toBe(provider.material(role))
  })
})

const LINERS = Object.values(builtinGutterLiners.entries)

describe('NeutralMaterialProvider gutter lining roles', () => {
  it('names a lining role after its liner', () => {
    expect(gutterLiningRole('copper')).toBe('gutterLining-copper')
  })

  it.each(LINERS)(
    'gives the $id lining role the registry color and its own name',
    ({ id, color }) => {
      const material = roofMaterial(gutterLiningRole(id))

      expect(material.name).toBe(`gutterLining-${id}`)
      expect(material.color.getHex()).toBe(new THREE.Color(color).getHex())
    },
  )

  it.each(LINERS)(
    'draws the $id lining role on the front side, opaque and unbiased in depth',
    ({ id }) => {
      const material = roofMaterial(gutterLiningRole(id))

      expect(material.side).toBe(THREE.FrontSide)
      expect(material.transparent).toBe(false)
      expect(material.polygonOffset).toBe(false)
    },
  )
})
