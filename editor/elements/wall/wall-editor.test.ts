import { describe, expect, it } from 'vitest'
import {
  DEFAULT_IMPERIAL_PREFERENCES,
  DEFAULT_METRIC_PREFERENCES,
  formatLength,
  lengthFormatOptions,
} from '../../../core'
import { WALL_LENGTH_MM, wallNode } from '../../plan/overlay-element-fixtures-test-support'
import { wallEditor } from './wall-editor'

describe('wallEditor measure', () => {
  it('reads a wall by its metric length', () => {
    expect(wallEditor.measure?.(wallNode(), DEFAULT_METRIC_PREFERENCES)).toBe(', 3.00 m')
  })

  it('re-formats the wall length under imperial preferences', () => {
    const imperialLength = formatLength(
      WALL_LENGTH_MM,
      lengthFormatOptions(DEFAULT_IMPERIAL_PREFERENCES),
    )

    const clause = wallEditor.measure?.(wallNode(), DEFAULT_IMPERIAL_PREFERENCES)

    expect(clause).toBe(`, ${imperialLength}`)
    expect(clause).not.toBe(wallEditor.measure?.(wallNode(), DEFAULT_METRIC_PREFERENCES))
  })
})

describe('wallEditor anchor', () => {
  it('anchors a wall at the midpoint of its endpoints', () => {
    expect(wallEditor.anchor?.(wallNode())).toEqual({ x: WALL_LENGTH_MM / 2, y: 0 })
  })
})

describe('wallEditor moveGhost', () => {
  it('draws the world segment of a wall from its start to its end', () => {
    expect(wallEditor.moveGhost?.(wallNode())).toEqual([
      { start: { x: 0, y: 0 }, end: { x: WALL_LENGTH_MM, y: 0 } },
    ])
  })
})
