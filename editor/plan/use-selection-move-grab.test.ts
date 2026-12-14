import { afterEach, describe, expect, it } from 'vitest'
import { cleanup } from '@testing-library/react'

import { translateElements } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { sceneGraph } from '../../core/scene/scene-node-test-support'

import {
  BOX_SIDE_COUNT,
  chair,
  mountSelectionMove,
  stack,
  wall,
} from './selection-move-test-support'

afterEach(cleanup)

const STACK_KEY = 'chimney:stack'
const ON_THE_STACK = { x: 2000, y: 2000 }
const ON_THE_CHAIR = { x: 1200, y: 700 }
const MOVE_BY = { x: 500, y: 300 }
const STACK_MOVE_BY = { x: 500, y: 0 }

function selectedStack() {
  const graph = sceneGraph({ elements: { chimney: [stack] } })
  return mountSelectionMove({ graph, selectedIds: new Set([STACK_KEY]) })
}

describe('useSelectionMove grab', () => {
  it('begins a drag from a press on a selected chimney stack, with a box of four sides as the ghost', () => {
    const mounted = selectedStack()

    expect(mounted.press(ON_THE_STACK)).toBe(true)
    expect(mounted.ghost()).toHaveLength(BOX_SIDE_COUNT)
  })

  it('moves a selected chimney stack by the pointer displacement when it is released', () => {
    const mounted = selectedStack()
    const after = { x: ON_THE_STACK.x + STACK_MOVE_BY.x, y: ON_THE_STACK.y + STACK_MOVE_BY.y }
    mounted.press(ON_THE_STACK)
    mounted.move(after)

    mounted.release(after)

    expect(mounted.dispatch).toHaveBeenCalledTimes(1)
    expect(mounted.dispatch).toHaveBeenCalledWith(
      translateElements([elementRefOf(STACK_KEY)], STACK_MOVE_BY),
    )
  })

  it('begins the drag of a selected wall and furniture piece from a press on the piece, and moves both', () => {
    const graph = sceneGraph({ walls: [wall], furniture: [chair] })
    const mounted = mountSelectionMove({ graph, selectedIds: new Set([wall.id, chair.id]) })
    const after = { x: ON_THE_CHAIR.x + MOVE_BY.x, y: ON_THE_CHAIR.y + MOVE_BY.y }

    expect(mounted.press(ON_THE_CHAIR)).toBe(true)
    expect(mounted.ghost()).toHaveLength(1 + BOX_SIDE_COUNT)
    mounted.move(after)
    mounted.release(after)

    expect(mounted.dispatch).toHaveBeenCalledWith(
      translateElements([elementRefOf(wall.id), elementRefOf(chair.id)], MOVE_BY),
    )
  })
})
