import { describe, expect, it } from 'vitest'
import {
  DEFAULT_IMPERIAL_PREFERENCES,
  DEFAULT_METRIC_PREFERENCES,
  formatLength,
  lengthFormatOptions,
} from '../../../core'
import {
  DIMENSION_LENGTH_MM,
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
