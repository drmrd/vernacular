import { describe, expect, it } from 'vitest'
import {
  DEFAULT_IMPERIAL_PREFERENCES,
  DEFAULT_METRIC_PREFERENCES,
  formatAdaptiveLength,
  formatLength,
  linePath,
  pathEnd,
  pathStart,
  lengthFormatOptions,
} from '../../../core'
import type { Point, WallSceneNode } from '../../../core'
import { sceneNode } from '../../../core/scene/scene-node-test-support'
import { WALL_LENGTH_MM, wallNode } from '../../plan/overlay-element-fixtures-test-support'
import { wallEditor } from './wall-editor'

function wallBetween(start: Point, end: Point): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id: 'wall:a',
    kind: 'wall',
    floorId: 'g',
    path: linePath(start, end),
    thickness: 100,
  })
}

// A 3-4-5 slope: 5000 mm long, direction (0.6, 0.8).
const SLOPED = wallBetween({ x: 100, y: 200 }, { x: 3100, y: 4200 })
const REVERSED = wallBetween(pathEnd(SLOPED.path), pathStart(SLOPED.path))
const POINT_WALL = wallBetween({ x: 100, y: 200 }, { x: 100, y: 200 })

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

describe('wallEditor on sloped, reversed, and zero-length walls', () => {
  it.each([
    { shape: 'sloped', wall: SLOPED, anchor: { x: 1600, y: 2200 }, length: 5000 },
    { shape: 'zero-length', wall: POINT_WALL, anchor: { x: 100, y: 200 }, length: 0 },
  ])('anchors a $shape wall midway and reads its length', ({ wall, anchor, length }) => {
    expect(wallEditor.anchor?.(wall)).toEqual(anchor)
    expect(wallEditor.measure?.(wall, DEFAULT_METRIC_PREFERENCES)).toBe(
      `, ${formatAdaptiveLength(length, DEFAULT_METRIC_PREFERENCES)}`,
    )
  })

  it.each([
    { shape: 'sloped', wall: SLOPED },
    { shape: 'reversed', wall: REVERSED },
    { shape: 'zero-length', wall: POINT_WALL },
  ])('runs the ghost from the start of a $shape wall to its end', ({ wall }) => {
    expect(wallEditor.moveGhost?.(wall)).toEqual([
      { start: pathStart(wall.path), end: pathEnd(wall.path) },
    ])
  })
})
