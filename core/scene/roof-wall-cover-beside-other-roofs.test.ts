import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import { roofOfCorners, sampleFloor } from '../roof/joined-roof-samples-test-support'
import { straightPorch } from '../roof/porch-run-on-test-support'
import { HIP_KINDS, sampleRoof } from '../roof/roof-samples-test-support'
import { wall } from './abutted-wall-cover-test-support'
import { nodesOf } from './nodes-of'
import { porchKind } from './porch-kind'
import { projectOf } from './porch-reuse-test-support'
import { roofKind } from './roof-kind'
import { coverOf, drawnRoofing, heightsOver } from './roof-wall-cover-test-support'
import { deriveSceneGraph } from './scene-graph'

const southWall = wall({ x: 0, y: 0 }, { x: 10000, y: 0 })
const highHip = sampleRoof(HIP_KINDS, { overhang: 300, plateHeight: 3000 })
const westPorch = straightPorch(1000, 5000)

function eastPorch(plateHeight: number): Porch {
  return { ...straightPorch(5000, 9000), id: 'porch-east', plateHeight }
}

/** A roof that ends against the south wall beside the west porch and lies below its roof. */
const lowLeanTo: Roof = {
  ...roofOfCorners('roof-lean-to', [
    { point: { x: 5000, y: -2000 }, kind: 'eave' },
    { point: { x: 9000, y: -2000 }, kind: 'gable' },
    { point: { x: 9000, y: 0 }, kind: 'abutting' },
    { point: { x: 5000, y: 0 }, kind: 'gable' },
  ]),
  pitch: 0.25,
  rakeOverhang: 400,
  plateHeight: 1800,
}

/** The drawn roofing of the porches, and the wall cover of every roof and porch roof. */
function onSouthWall(roofs: Roof[], porches: Porch[]) {
  const floor = { ...sampleFloor('ground', 0, { roofs, porches }), walls: [southWall] }
  const graph = deriveSceneGraph({ ...projectOf([], []), floors: [floor] })
  const porchRoofs = nodesOf(graph, porchKind).flatMap(({ roof }) => roof ?? [])
  return {
    porchRoofing: porchRoofs.flatMap(drawnRoofing),
    cover: [...nodesOf(graph, roofKind), ...porchRoofs].flatMap(coverOf),
  }
}

describe('the wall cover of a porch roof beside a roof that ends against the same wall', () => {
  it.each([
    {
      beside: 'a lower porch roof',
      roofs: [],
      porches: [westPorch, eastPorch(2300)],
      xs: [4803, 5103, 5203],
      heights: [],
    },
    {
      beside: 'a porch roof of the same height',
      roofs: [],
      porches: [westPorch, eastPorch(2400)],
      xs: [4803, 5103, 5203],
      heights: [],
    },
    {
      beside: 'a lower porch roof under a house roof',
      roofs: [highHip],
      porches: [westPorch, eastPorch(2300)],
      xs: [4803, 5103, 5203],
      heights: [2974],
    },
    {
      beside: 'a lower porch roof that runs on over the house',
      roofs: [sampleRoof(HIP_KINDS, { overhang: 0, plateHeight: 2500 })],
      porches: [westPorch, eastPorch(2300)],
      xs: [4803, 5103, 5203],
      heights: [],
    },
    {
      beside: 'a lean-to roof',
      roofs: [lowLeanTo],
      porches: [westPorch],
      xs: [4803, 5103],
      heights: [],
    },
  ])(
    'adds no height over the wall where a porch roof lies above $beside',
    ({ roofs, porches, xs, heights }) => {
      const { porchRoofing, cover } = onSouthWall(roofs, porches)

      const points = xs.map((x) => ({ x, y: -53 }))
      expect(points.filter((point) => heightsOver(porchRoofing, point).length === 0)).toEqual([])
      expect(points.map((point) => heightsOver(cover, point))).toEqual(points.map(() => heights))
    },
  )
})
