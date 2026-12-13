import { describe, expect, it } from 'vitest'
import type { LabelContext } from '../elements/element-label'
import { createFloor } from '../model/factories'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../porch/porch-samples-test-support'
import { porchLabel } from './porch-label'
import { porchSceneNode, type PorchNodeContext, type PorchSceneNode } from './porch-scene-node'

const nodeContext: PorchNodeContext = {
  floor: createFloor('Ground', {
    id: 'floor-1',
    elevation: SAMPLE_PORCH_CONTEXT.floor.elevation,
    defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
  }),
  gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation,
}

const unnamed = porchSceneNode(samplePorch(), nodeContext)
const named: PorchSceneNode = { ...unnamed, name: 'Front porch' }
const emptyNamed: PorchSceneNode = { ...unnamed, name: '' }
const siblings = [unnamed, named, emptyNamed]
const context: LabelContext<PorchSceneNode> = { siblings }

describe('porchLabel', () => {
  it('gives the name of a named porch', () => {
    expect(porchLabel(named, 1, context)).toBe('Front porch')
  })

  it('gives the name of a named porch at any index', () => {
    expect(porchLabel(named, 0, context)).toBe('Front porch')
    expect(porchLabel(named, 2, context)).toBe('Front porch')
  })

  it('numbers a porch without a name by its index from 1', () => {
    expect(porchLabel(unnamed, 0, context)).toBe('Porch 1')
    expect(porchLabel(unnamed, 1, context)).toBe('Porch 2')
  })

  it('treats an empty name as no name', () => {
    expect(porchLabel(emptyNamed, 2, context)).toBe('Porch 3')
  })
})
