import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import type { PointerEvent } from 'react'

import { createSelectionStore } from '../../bridge'
import { linePath, type WallSceneNode } from '../../core'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'
import { buildCanvas, VIEWPORT } from './plan-selection-test-support'
import { usePlanSelection } from './use-plan-selection'

afterEach(cleanup)

const WALL_THICKNESS_MM = 114
const wall = sceneNode<WallSceneNode>({
  id: 'wall:a',
  kind: 'wall',
  floorId: 'g',
  path: linePath({ x: 300, y: 300 }, { x: 700, y: 700 }),
  thickness: WALL_THICKNESS_MM,
})

// The world point (500, 500) on the wall; scale 1 and a y offset of 4000 put it at screen (500, 3500).
const ON_THE_WALL = { x: 500, y: 3500 }
const TWO_PX = 2
const FAR_PX = 50

function mountSelection() {
  const selection = createSelectionStore()
  const plan = renderHook(() =>
    usePlanSelection({
      graph: sceneGraph({ walls: [wall] }),
      selection,
      tool: 'select',
      viewport: VIEWPORT,
      setViewport: () => {},
      hiddenNodeIds: new Set(),
    }),
  )
  const canvas = buildCanvas()
  const send = (handler: 'onPointerDown' | 'onPointerMove' | 'onPointerUp', dx: number): void => {
    const event = {
      clientX: ON_THE_WALL.x + dx,
      clientY: ON_THE_WALL.y,
      button: 0,
      buttons: handler === 'onPointerUp' ? 0 : 1,
      pointerId: 1,
      pointerType: 'mouse',
      currentTarget: canvas,
    } as unknown as PointerEvent<HTMLCanvasElement>
    act(() => void plan.result.current[handler](event))
  }
  return { send, selected: () => selection.getSelectedIds() }
}

describe('a press on a wall under the Select tool that is released', () => {
  it('after 2 px of travel selects the wall, as a click', () => {
    const plan = mountSelection()

    plan.send('onPointerDown', 0)
    plan.send('onPointerMove', TWO_PX)
    plan.send('onPointerUp', TWO_PX)

    expect(plan.selected()).toEqual(new Set(['wall:a']))
  })

  it('past the drag threshold with no move between still selects the wall at the press point', () => {
    const plan = mountSelection()

    plan.send('onPointerDown', 0)
    plan.send('onPointerUp', FAR_PX)

    expect(plan.selected()).toEqual(new Set(['wall:a']))
  })
})
