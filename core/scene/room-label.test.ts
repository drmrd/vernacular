import { describe, expect, it } from 'vitest'
import type { LabelContext } from '../elements/element-label'
import type { Point } from '../model/types'
import { roomLabel } from './room-label'
import type { RoomSceneNode } from './scene-graph'
import { sceneNode } from './scene-node-test-support'

const SQUARE: Point[] = [
  { x: 0, y: 0 },
  { x: 3000, y: 0 },
  { x: 3000, y: 3000 },
  { x: 0, y: 3000 },
]

function room(id: string, name?: string): RoomSceneNode {
  return sceneNode<RoomSceneNode>({
    id: `room:${id}`,
    kind: 'room',
    floorId: 'g',
    polygon: SQUARE,
    clearPolygon: SQUARE,
    area: 9_000_000,
    ...(name === undefined ? {} : { name }),
  })
}

const siblings = [room('a'), room('b'), room('c', 'Kitchen')]
const context: LabelContext<RoomSceneNode> = { siblings }

describe('roomLabel', () => {
  it('reads "Room" and the name of a named room', () => {
    expect(roomLabel(siblings[2]!, 2, context)).toBe('Room Kitchen')
  })

  it('numbers a room without a name by its index from 1', () => {
    expect(roomLabel(siblings[0]!, 0, context)).toBe('Room 1')
    expect(roomLabel(siblings[1]!, 1, context)).toBe('Room 2')
  })

  it('numbers a room with an empty name by its index from 1', () => {
    const unnamed = room('d', '')

    expect(roomLabel(unnamed, 3, context)).toBe('Room 4')
  })
})
