import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import {
  insideCornerPorch,
  wrapAroundPorch,
} from '../porch/porch-inside-corner-samples-test-support'
import { mainRoof } from '../roof/joined-roof-samples-test-support'
import {
  porchNodeOfId,
  porchNodesTwice,
  projectOf,
  roofNodeOfId,
  roofNodesTwice,
  withChanged,
} from './porch-reuse-test-support'

const STEEPER_PITCH = 0.9
const WIDER_OVERHANG_MM = 450
const APART_MM = 30_000

function movedEast(porch: Porch, distance: number): Porch {
  return {
    ...porch,
    outline: porch.outline.map((edge) => ({
      ...edge,
      start: { ...edge.start, x: edge.start.x + distance },
    })),
  }
}

describe('reusing the node of a porch whose roof joins the roofs around it', () => {
  it('gives the porch a new node when the roof of the house beside it changes pitch', () => {
    const porch = wrapAroundPorch()
    const project = projectOf([mainRoof()], [porch])
    const steeper = withChanged(project, { roof: { ...mainRoof(), pitch: STEEPER_PITCH } })

    const { before, after } = porchNodesTwice(project, steeper)

    expect(porchNodeOfId(after, porch.id)).not.toBe(porchNodeOfId(before, porch.id))
  })

  it('gives the roof of the house a new node when the porch beside it gets a wider overhang', () => {
    const porch = wrapAroundPorch()
    const project = projectOf([mainRoof()], [porch])
    const wider = withChanged(project, {
      porch: { ...porch, roof: { pitch: 0.25, overhang: WIDER_OVERHANG_MM } },
    })

    const { before, after } = roofNodesTwice(project, wider)

    expect(roofNodeOfId(after, mainRoof().id)).not.toBe(roofNodeOfId(before, mainRoof().id))
  })
})

describe('two porches with inside corners on one floor', () => {
  it('give each porch roof planes of its own edges and no plane of the other porch', () => {
    const wrapAround = wrapAroundPorch()
    const angle = movedEast(insideCornerPorch(), APART_MM)
    const project = projectOf([], [wrapAround, angle])

    const nodes = porchNodesTwice(project, project).after

    expect(planeEdgesOf(porchNodeOfId(nodes, wrapAround.id))).toStrictEqual([
      ['porch-wrap-around', 'east-end'],
      ['porch-wrap-around', 'north-end'],
      ['porch-wrap-around', 'south'],
      ['porch-wrap-around', 'west'],
    ])
    expect(planeEdgesOf(porchNodeOfId(nodes, angle.id))).toStrictEqual([
      ['porch-inside-corner', 'bay-south'],
      ['porch-inside-corner', 'bay-west'],
      ['porch-inside-corner', 'south'],
      ['porch-inside-corner', 'west-end'],
    ])
  })
})

function planeEdgesOf(node: { roof?: { planes: readonly { surface: unknown }[] } }): string[][] {
  return (node.roof?.planes ?? [])
    .map(({ surface }) => surface as { porchId: string; edgeId: string })
    .map(({ porchId, edgeId }) => [porchId, edgeId] as string[])
    .sort((a, b) => `${a[0]}|${a[1]}`.localeCompare(`${b[0]}|${b[1]}`))
}
