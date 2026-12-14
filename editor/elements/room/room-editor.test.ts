import { describe, expect, it } from 'vitest'
import { DEFAULT_METRIC_PREFERENCES, type Point } from '../../../core'
import {
  L_SHAPED_ROOM_CENTROID,
  lShapedRoomNode,
  roomNode,
} from '../../plan/overlay-element-fixtures-test-support'
import { roomEditor } from './room-editor'

const ONE_HOLE: Point[][] = [
  [
    { x: 1, y: 1 },
    { x: 2, y: 1 },
    { x: 2, y: 2 },
  ],
]
const TWO_HOLES: Point[][] = [
  ...ONE_HOLE,
  [
    { x: 3, y: 3 },
    { x: 4, y: 3 },
    { x: 4, y: 4 },
  ],
]

describe('roomEditor measure', () => {
  it('reads a room by its area in square meters, whether or not it has a name', () => {
    expect(roomEditor.measure?.(roomNode('Kitchen'), DEFAULT_METRIC_PREFERENCES)).toBe(', 12 m²')
    expect(roomEditor.measure?.(roomNode(), DEFAULT_METRIC_PREFERENCES)).toBe(', 12 m²')
  })

  it('announces a single interior void after the area', () => {
    expect(roomEditor.measure?.(roomNode(undefined, ONE_HOLE), DEFAULT_METRIC_PREFERENCES)).toBe(
      ', 12 m², with an interior void',
    )
  })

  it('pluralizes the clause when a room has more than one interior void', () => {
    expect(roomEditor.measure?.(roomNode(undefined, TWO_HOLES), DEFAULT_METRIC_PREFERENCES)).toBe(
      ', 12 m², with 2 interior voids',
    )
  })
})

describe('roomEditor anchor', () => {
  it('anchors a room at the centroid of its polygon, not at the center of its bounds', () => {
    expect(roomEditor.anchor?.(lShapedRoomNode())).toEqual(L_SHAPED_ROOM_CENTROID)
  })
})
