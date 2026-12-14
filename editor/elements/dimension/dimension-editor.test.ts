import { describe, expect, it } from 'vitest'
import {
  DEFAULT_IMPERIAL_PREFERENCES,
  DEFAULT_METRIC_PREFERENCES,
  formatLength,
  lengthFormatOptions,
} from '../../../core'
import {
  DIMENSION_LENGTH_MM,
  DIMENSION_OFFSET_MM,
  dimensionNode,
} from '../../plan/overlay-element-fixtures-test-support'
import { dimensionEditor } from './dimension-editor'

describe('dimensionEditor measure', () => {
  it('reads a dimension by its metric length', () => {
    expect(dimensionEditor.measure?.(dimensionNode(), DEFAULT_METRIC_PREFERENCES)).toBe(', 2.50 m')
  })

  it('re-formats the dimension length under imperial preferences', () => {
    const imperialLength = formatLength(
      DIMENSION_LENGTH_MM,
      lengthFormatOptions(DEFAULT_IMPERIAL_PREFERENCES),
    )

    expect(dimensionEditor.measure?.(dimensionNode(), DEFAULT_IMPERIAL_PREFERENCES)).toBe(
      `, ${imperialLength}`,
    )
  })
})

describe('dimensionEditor anchor', () => {
  it('anchors a dimension at the midpoint of its offset dimension line', () => {
    expect(dimensionEditor.anchor?.(dimensionNode())).toEqual({
      x: DIMENSION_LENGTH_MM / 2,
      y: DIMENSION_OFFSET_MM,
    })
  })
})

describe('dimensionEditor moveGhost', () => {
  it('draws the world segment of a dimension between its two points, not its offset line', () => {
    expect(dimensionEditor.moveGhost?.(dimensionNode())).toEqual([
      { start: { x: 0, y: 0 }, end: { x: DIMENSION_LENGTH_MM, y: 0 } },
    ])
  })
})
