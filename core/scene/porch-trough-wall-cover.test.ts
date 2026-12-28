import { describe, expect, it } from 'vitest'
import { houseProject } from '../bay/bay-house-test-support'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import { PORCH_GUTTER, withPorchGutters } from '../porch/porch-gutter-samples-test-support'
import { nodesOf } from './nodes-of'
import { porchKind } from './porch-kind'
import { coverOf, heightsOver, troughFloors } from './roof-wall-cover-test-support'
import { deriveSceneGraph } from './scene-graph'
import { frontPorch, houseRoof, houseWithPorch, topOver } from './walls-beside-porches-test-support'

const TROUGH_FLOOR_MM = 2225
/** Places on the south wall, by its outer face and by its room face, past the ends of the porch. */
const ON_THE_WALL_UNDER_A_TROUGH = [
  { x: 5250, y: -50 },
  { x: 5170, y: 20 },
  { x: 750, y: -50 },
  { x: 830, y: 20 },
]

/** What the porch draws and puts over walls, and the top of the south wall at a place. */
function sceneOf(porch: Porch, roofs: Roof[]) {
  const guttered = withPorchGutters(porch, { east: PORCH_GUTTER, west: PORCH_GUTTER })
  const graph = deriveSceneGraph(houseProject(houseWithPorch(guttered, { roofs })))
  const roof = nodesOf(graph, porchKind)[0]!.roof!
  return {
    troughs: troughFloors(roof),
    cover: coverOf(roof),
    topOf: (point: { x: number; y: number }) => topOver(graph, 'south', point),
  }
}

describe('a trough of a porch that runs on over the wall into the house roof', () => {
  it.each([
    { edge: 'the outer face of the wall', porch: frontPorch() },
    { edge: 'the center line of the wall', porch: frontPorch({ north: 0 }) },
  ])('puts its floor over the wall, for a porch drawn to $edge', ({ porch }) => {
    const { troughs, cover } = sceneOf(porch, [houseRoof(2300)])

    for (const place of ON_THE_WALL_UNDER_A_TROUGH) {
      expect(heightsOver(troughs, place)).toEqual([TROUGH_FLOOR_MM])
      expect(heightsOver(cover, place)).toEqual([TROUGH_FLOOR_MM])
    }
  })

  it('cuts the wall down to its floor', () => {
    const { topOf } = sceneOf(frontPorch(), [houseRoof(2300)])

    expect(ON_THE_WALL_UNDER_A_TROUGH.map(topOf)).toEqual(
      ON_THE_WALL_UNDER_A_TROUGH.map(() => TROUGH_FLOOR_MM),
    )
  })

  it('puts nothing over the wall where the porch ends against it', () => {
    const { cover } = sceneOf(frontPorch({ north: 0 }), [])

    expect(ON_THE_WALL_UNDER_A_TROUGH.flatMap((place) => heightsOver(cover, place))).toEqual([])
  })
})
