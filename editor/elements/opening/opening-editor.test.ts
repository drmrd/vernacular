import { describe, expect, it } from 'vitest'
import { DEFAULT_METRIC_PREFERENCES } from '../../../core'
import { windowNode } from '../../plan/overlay-element-fixtures-test-support'
import { openingEditor } from './opening-editor'

describe('openingEditor measure', () => {
  it('reads an opening by its width', () => {
    expect(openingEditor.measure?.(windowNode(), DEFAULT_METRIC_PREFERENCES)).toBe(', 90.0 cm wide')
  })
})

describe('openingEditor anchor', () => {
  it('anchors an opening at its own center, verbatim', () => {
    const node = windowNode()

    expect(openingEditor.anchor?.(node)).toEqual(node.center)
  })
})
