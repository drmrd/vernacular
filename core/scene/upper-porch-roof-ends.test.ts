import { describe, expect, it } from 'vitest'

import { createEmptyProject, createFloor } from '../model/factories'
import type { Porch } from '../model/porch'
import type { Project } from '../model/types'
import { samplePorch } from '../porch/porch-samples-test-support'
import { nodesOf } from './nodes-of'
import { porchKind } from './porch-kind'
import {
  expectParts,
  expectTiling,
  strip,
  type Surface,
  wallOf,
} from './roof-gable-wall-parts-test-support'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const STORY_MM = 3000
const DEPTH_MM = 2400
const LENGTH_MM = 6000
const OVERHANG_MM = 300
const HALF_WALL_MM = 57

/** The roof rises toward the house from the south eave, 300 out from the plate line. */
const slope: Surface = ({ y }) => 2700 + 0.25 * y

/** The sample porch with a shed roof: an eave to the south, and a gable at each end. */
function shedPorch(): Porch {
  const porch = samplePorch()
  return {
    ...porch,
    outline: porch.outline.map((edge) =>
      edge.id === 'east' || edge.id === 'west' ? { ...edge, roofEdge: 'gable' as const } : edge,
    ),
  }
}

/** The node of the porch on the upper of two stories. */
function upperPorchNode() {
  const empty = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  const project: Project = {
    ...empty,
    floors: [
      createFloor('Ground', { id: 'ground', elevation: 0 }),
      { ...createFloor('Upper', { id: 'upper', elevation: STORY_MM }), porches: [shedPorch()] },
    ],
  }
  const [node] = nodesOf(createSceneGraphDeriver()(project), porchKind)
  if (node?.roof === undefined) throw new Error('the upper porch has no roof node')
  return { node, roof: node.roof }
}

describe('a porch with a shed roof over another story', () => {
  it('has no apron', () => {
    expect(upperPorchNode().node.aprons).toEqual([])
  })

  it.each([
    { edgeId: 'east', at: LENGTH_MM },
    { edgeId: 'west', at: 0 },
  ])('cuts its $edgeId gable wall to the roof', ({ edgeId, at }) => {
    const wall = wallOf(upperPorchNode().roof, edgeId)

    expectParts(wall, [strip([at - HALF_WALL_MM, at + HALF_WALL_MM], [0, DEPTH_MM], slope)])
    expectTiling(wall, DEPTH_MM * 2 * HALF_WALL_MM)
  })

  it('closes its eave box at the outer line of each gable end, up to the roof', () => {
    const { eaveEnds } = upperPorchNode().roof

    const ends = eaveEnds.filter(({ kind }) => kind === 'end')

    expect(ends.map(({ corners }) => corners[0].x).sort((a, b) => a - b)).toEqual([
      -OVERHANG_MM,
      LENGTH_MM + OVERHANG_MM,
    ])
    for (const { corners } of ends) {
      const top = Math.max(...corners.map(({ height }) => height))
      expect(new Set(corners.map(({ x }) => x)).size).toBe(1)
      expect(top).toBeCloseTo(slope({ x: 0, y: 0 }), 2)
    }
  })
})
