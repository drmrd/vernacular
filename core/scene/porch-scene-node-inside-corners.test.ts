import { describe, expect, it } from 'vitest'
import { createFloor } from '../model/factories'
import { wrapAroundPorch } from '../porch/porch-inside-corner-samples-test-support'
import { SAMPLE_PORCH_CONTEXT } from '../porch/porch-samples-test-support'
import { sampleRoof } from '../roof/roof-samples-test-support'
import { nodesOf } from './nodes-of'
import { projectOf } from './porch-reuse-test-support'
import { porchSceneNode, type PorchNodeContext } from './porch-scene-node'
import { roofKind } from './roof-kind'
import { deriveSceneGraph } from './scene-graph'

const WRAP_AROUND_CORNERS = 6
const UPPER_STORY_PLATE_MM = 5600

const context: PorchNodeContext = {
  floor: createFloor('Ground', {
    id: 'floor-1',
    elevation: SAMPLE_PORCH_CONTEXT.floor.elevation,
    defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
  }),
  gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation,
}

describe('the scene node of a roofed wrap-around porch', () => {
  it('derives a deck with the six corners of its outline', () => {
    const node = porchSceneNode(wrapAroundPorch(), context)

    expect(node.deck?.outline).toHaveLength(WRAP_AROUND_CORNERS)
  })
})

describe('a house roof one story above a roofed wrap-around porch', () => {
  it('keeps the node that it has without the porch', () => {
    const roof = sampleRoof({}, { plateHeight: UPPER_STORY_PLATE_MM })

    const alone = nodesOf(deriveSceneGraph(projectOf([roof], [])), roofKind)
    const abovePorch = nodesOf(deriveSceneGraph(projectOf([roof], [wrapAroundPorch()])), roofKind)

    expect(alone).toHaveLength(1)
    expect(abovePorch).toStrictEqual(alone)
  })
})
