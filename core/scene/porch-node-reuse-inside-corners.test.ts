import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import {
  insideCornerPorch,
  wrapAroundPorch,
} from '../porch/porch-inside-corner-samples-test-support'
import { mainRoof, roofOfCorners } from '../roof/joined-roof-samples-test-support'
import {
  porchNodeOfId,
  porchNodesTwice,
  projectOf,
  roofNodeOfId,
  roofNodesTwice,
  withChanged,
} from './porch-reuse-test-support'

const FAR_OFFSET_MM = 30_000
const FAR_SIDE_MM = 4000
const WIDER_OVERHANG_MM = 450

function farRoof(): Roof {
  const corner = (x: number, y: number) => ({
    point: { x: FAR_OFFSET_MM + x, y },
    kind: 'eave' as const,
  })
  return roofOfCorners('roof-far', [
    corner(0, 0),
    corner(FAR_SIDE_MM, 0),
    corner(FAR_SIDE_MM, FAR_SIDE_MM),
    corner(0, FAR_SIDE_MM),
  ])
}

function withWiderOverhang(porch: Porch): Porch {
  return { ...porch, roof: { pitch: 0.25, overhang: WIDER_OVERHANG_MM } }
}

describe('reusing the scene nodes of porches with inside corners', () => {
  it('keeps the porch node when the project is derived again unchanged', () => {
    const project = projectOf([mainRoof()], [wrapAroundPorch()])

    const { before, after } = porchNodesTwice(project, { ...project })

    expect(porchNodeOfId(after, 'porch-wrap-around')).toBe(
      porchNodeOfId(before, 'porch-wrap-around'),
    )
  })

  it('keeps the node of a roof that no body of the porch overlaps', () => {
    const porch = insideCornerPorch()
    const project = projectOf([farRoof()], [porch])
    const changed = withChanged(project, { porch: withWiderOverhang(porch) })

    const { before, after } = roofNodesTwice(project, changed)

    expect(roofNodeOfId(after, 'roof-far')).toBe(roofNodeOfId(before, 'roof-far'))
  })
})
