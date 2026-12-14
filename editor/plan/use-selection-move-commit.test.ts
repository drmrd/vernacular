import { afterEach, describe, expect, it } from 'vitest'
import { cleanup } from '@testing-library/react'

import { translateElements } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { sceneGraph } from '../../core/scene/scene-node-test-support'

import { chair, mountSelectionMove, ON_THE_WALL, room, wall } from './selection-move-test-support'

afterEach(cleanup)

const MOVE_BY = { x: 500, y: 300 }
const AFTER_MOVE = { x: ON_THE_WALL.x + MOVE_BY.x, y: ON_THE_WALL.y + MOVE_BY.y }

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
