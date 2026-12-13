import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import type { PointerEvent } from 'react'

import { createFloor, porchSceneNode } from '../../core'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../../core/porch/porch-samples-test-support'
import { sceneGraph } from '../../core/scene/scene-node-test-support'

import { usePlanHover } from './use-plan-hover'
import type { Viewport } from './viewport'

afterEach(cleanup)

const CANVAS_SIDE_PX = 8000
// scale 1 with a y offset of 4000 puts the world point (3000, 1200) at screen point (3000, 2800).
const VIEWPORT: Viewport = { scale: 1, offset: { x: 0, y: 4000 } }
const OVER_THE_DECK = { x: 3000, y: 2800 }
const OFF_THE_PORCH = { x: 7900, y: 100 }

const porch = porchSceneNode(samplePorch(), {
  floor: createFloor('Ground', {
    id: 'floor-1',
    elevation: SAMPLE_PORCH_CONTEXT.floor.elevation,
    defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
  }),
  gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation,
})

function hoverAt(at: { x: number; y: number }, selectedIds: ReadonlySet<string> = new Set()) {
  const canvas = document.createElement('canvas')
  canvas.width = CANVAS_SIDE_PX
  canvas.height = CANVAS_SIDE_PX
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, CANVAS_SIDE_PX, CANVAS_SIDE_PX)
  const hook = renderHook(() =>
    usePlanHover({
      graph: sceneGraph({ elements: { porch: [porch] } }),
      selectedIds,
      tool: 'select',
      viewport: VIEWPORT,
    }),
  )
  const event = {
    clientX: at.x,
    clientY: at.y,
    buttons: 0,
    currentTarget: canvas,
  } as unknown as PointerEvent<HTMLCanvasElement>
  act(() => {
    hook.result.current.onPointerMove(event)
  })
  return hook.result.current.hoveredId
}

describe('usePlanHover', () => {
  it('names the hovered element by its element key', () => {
    expect(hoverAt(OVER_THE_DECK)).toBe(`porch:${porch.element.id}`)
  })

  it('names nothing over empty plan', () => {
    expect(hoverAt(OFF_THE_PORCH)).toBeUndefined()
  })

  it('names nothing over an element that is already selected', () => {
    expect(hoverAt(OVER_THE_DECK, new Set([`porch:${porch.element.id}`]))).toBeUndefined()
  })
})
