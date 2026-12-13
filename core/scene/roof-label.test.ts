import { describe, expect, it } from 'vitest'
import type { LabelContext } from '../elements/element-label'
import { createFloor } from '../model/factories'
import { HIP_KINDS, sampleRoof } from '../roof/roof-samples-test-support'
import { roofLabel } from './roof-label'
import { roofSceneNode, type RoofSceneNode } from './roof-scene-node'

const floor = createFloor('Ground', { id: 'f1', elevation: 0, defaultCeilingHeight: 2700 })
const first = roofSceneNode(sampleRoof(HIP_KINDS), floor)
const second: RoofSceneNode = {
  ...first,
  id: 'roof:other',
  element: { kind: 'roof', id: 'other' },
  roofId: 'other',
}
const siblings = [first, second]
const context: LabelContext<RoofSceneNode> = { siblings }

describe('roofLabel', () => {
  it('numbers the first roof from 1', () => {
    expect(roofLabel(first, 0, context)).toBe('Roof 1')
  })

  it('numbers the second roof 2', () => {
    expect(roofLabel(second, 1, context)).toBe('Roof 2')
  })
})
