import { afterEach, describe, expect, it } from 'vitest'
import { cleanup } from '@testing-library/react'

import { translateElements, type FurnitureSceneNode, type RoomSceneNode } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

import { mountSelectionMove, ON_THE_WALL, wall } from './selection-move-test-support'

afterEach(cleanup)

const MOVE_BY = { x: 500, y: 300 }
const AFTER_MOVE = { x: ON_THE_WALL.x + MOVE_BY.x, y: ON_THE_WALL.y + MOVE_BY.y }

const chair = sceneNode<FurnitureSceneNode>({
  id: 'furniture:chair',
  kind: 'furniture',
  floorId: 'g',
  footprintCorners: [
    { x: 1000, y: 500 },
    { x: 1400, y: 500 },
    { x: 1400, y: 900 },
    { x: 1000, y: 900 },
  ],
  elevationZ: 0,
  height: 800,
  assetRef: { scope: 'project', contentHash: 'deadbeef' },
})

const SQUARE = [
  { x: 0, y: 0 },
  { x: 4000, y: 0 },
  { x: 4000, y: 2000 },
  { x: 0, y: 2000 },
]

const room = sceneNode<RoomSceneNode>({
  id: 'room:r',
  kind: 'room',
  floorId: 'g',
  polygon: SQUARE,
  clearPolygon: SQUARE,
  area: 8,
})

function dragFrom(selectedIds: ReadonlySet<string>) {
  const graph = sceneGraph({ walls: [wall], rooms: [room], furniture: [chair] })
  const mounted = mountSelectionMove({ graph, selectedIds })
  mounted.press(ON_THE_WALL)
  mounted.move(AFTER_MOVE)
  return mounted
}

describe('useSelectionMove commit', () => {
  it('moves a wall and a piece of furniture together in one command when the wall is grabbed', () => {
    const mounted = dragFrom(new Set(['wall:a', 'furniture:chair']))

    mounted.release(AFTER_MOVE)

    expect(mounted.dispatch).toHaveBeenCalledTimes(1)
    expect(mounted.dispatch).toHaveBeenCalledWith(
      translateElements([elementRefOf('wall:a'), elementRefOf('furniture:chair')], MOVE_BY),
    )
  })

  it('names the wall only when its room is selected with it, since a room cannot move', () => {
    const mounted = dragFrom(new Set(['wall:a', 'room:r']))

    mounted.release(AFTER_MOVE)

    expect(mounted.dispatch).toHaveBeenCalledTimes(1)
    expect(mounted.dispatch).toHaveBeenCalledWith(
      translateElements([elementRefOf('wall:a')], MOVE_BY),
    )
  })

  it('commits nothing, and still ends the drag, when the selection was cleared during the drag', () => {
    const mounted = dragFrom(new Set(['wall:a']))
    mounted.selection.clear()

    expect(mounted.release(AFTER_MOVE)).toBe(true)
    expect(mounted.dispatch).not.toHaveBeenCalled()
    expect(mounted.ghost()).toEqual([])
  })
})
