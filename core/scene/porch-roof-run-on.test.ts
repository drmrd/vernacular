import { describe, expect, it } from 'vitest'
import { createElementKindRegistry } from '../elements/element-kind'
import { createEmptyProject } from '../model/factories'
import type { Project } from '../model/types'
import { mainRoof, oneStory, wallHeightPorch } from '../roof/joined-roof-samples-test-support'
import { nodesOf } from './nodes-of'
import { porchKind } from './porch-kind'
import type { PorchSceneNode } from './porch-scene-node'
import { roofKind } from './roof-kind'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const RUN_ON_Y_MM = 1500
const Y_TOLERANCE_MM = 1
const STEEPER_PITCH = 0.9

const registry = createElementKindRegistry([roofKind, porchKind])

function projectOf(building: Pick<Project, 'floors'>): Project {
  const empty = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return { ...empty, ...building }
}

function porchNodeIn(
  project: Project,
  derive = createSceneGraphDeriver(registry).derive,
): PorchSceneNode {
  const [node] = nodesOf(derive(project), porchKind)
  if (node === undefined) throw new Error('no porch node')
  return node
}

function largestPieceY(node: PorchSceneNode): number {
  const ys = (node.roof?.planes ?? []).flatMap((plane) =>
    plane.pieces.flatMap((piece) => piece.map((point) => point.y)),
  )
  return Math.max(...ys)
}

describe('the porch roof of a porch that stands above the main eave', () => {
  const project = projectOf(oneStory([mainRoof()], [wallHeightPorch()]))

  function withMainPitch(pitch: number): Project {
    const [floor] = project.floors
    if (floor === undefined) throw new Error('no floor')
    const roofs = (floor.roofs ?? []).map((roof) => ({ ...roof, pitch }))
    return { ...project, floors: [{ ...floor, roofs }] }
  }

  it('draws the porch roof planes out to the valleys and rebuilds them when the main pitch changes', () => {
    const { derive } = createSceneGraphDeriver(registry)
    const before = porchNodeIn(project, derive)

    const after = porchNodeIn(withMainPitch(STEEPER_PITCH), derive)

    expect(Math.abs(largestPieceY(before) - RUN_ON_Y_MM)).toBeLessThanOrEqual(Y_TOLERANCE_MM)
    expect(after).not.toBe(before)
    expect(Math.abs(largestPieceY(after) - RUN_ON_Y_MM)).toBeGreaterThan(Y_TOLERANCE_MM)
  })
})
