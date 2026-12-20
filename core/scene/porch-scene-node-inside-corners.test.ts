import { describe, expect, it } from 'vitest'
import { createFloor } from '../model/factories'
import { wrapAroundPorch } from '../porch/porch-inside-corner-samples-test-support'
import { SAMPLE_PORCH_CONTEXT } from '../porch/porch-samples-test-support'
import { porchSceneNode, type PorchNodeContext } from './porch-scene-node'

const WRAP_AROUND_CORNERS = 6

const context: PorchNodeContext = {
  floor: createFloor('Ground', {
    id: 'floor-1',
    elevation: SAMPLE_PORCH_CONTEXT.floor.elevation,
    defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
  }),
  gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation,
}

describe('the scene node of a roofed wrap-around porch', () => {
  it('derives a deck with the six corners of its outline and carries no roof', () => {
    const node = porchSceneNode(wrapAroundPorch(), context)

    expect(node.deck?.outline).toHaveLength(WRAP_AROUND_CORNERS)
    expect(node.roof).toBeUndefined()
  })
})
