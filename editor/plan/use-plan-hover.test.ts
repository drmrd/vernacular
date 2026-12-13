import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import type { PointerEvent } from 'react'

import {
  createFloor,
  porchSceneNode,
  roofSceneNode,
  type DimensionSceneNode,
  type RoomSceneNode,
  type SceneGraph,
} from '../../core'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../../core/porch/porch-samples-test-support'
import { HIP_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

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

// A 10 m by 6 m hip roof whose eave runs from -400 to 10400 and from -400 to 6400.
const roof = roofSceneNode(
  sampleRoof(HIP_KINDS),
  createFloor('Ground', { id: 'f1', elevation: 0, defaultCeilingHeight: 2700 }),
)
// The south eave midpoint, world (5000, -400), seen through the viewport.
const OVER_THE_SOUTH_EAVE = { x: 5000, y: 4400 }

const ROOM_POLYGON = [
  { x: -1000, y: -1000 },
  { x: 11000, y: -1000 },
  { x: 11000, y: 7000 },
  { x: -1000, y: 7000 },
]
const roomUnderTheEave = sceneNode<RoomSceneNode>({
  id: 'room:a',
  kind: 'room',
  floorId: 'g',
  polygon: ROOM_POLYGON,
  area: 0,
  clearPolygon: ROOM_POLYGON,
})

const dimension = sceneNode<DimensionSceneNode>({
  id: 'dimension:d1',
  kind: 'dimension',
  floorId: 'g',
  start: { x: 0, y: 2000 },
  end: { x: 4000, y: 2000 },
  offset: 0,
  length: 4000,
})
const OVER_THE_DIMENSION = { x: 2000, y: 2000 }

const porchGraph = sceneGraph({ elements: { porch: [porch] } })

interface HoverScene {
  graph?: SceneGraph
  selectedIds?: ReadonlySet<string>
  hiddenNodeIds?: ReadonlySet<string>
}

function hoverAt(
  at: { x: number; y: number },
  { graph = porchGraph, selectedIds = new Set(), hiddenNodeIds = new Set() }: HoverScene = {},
) {
  const canvas = document.createElement('canvas')
  canvas.width = CANVAS_SIDE_PX
  canvas.height = CANVAS_SIDE_PX
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, CANVAS_SIDE_PX, CANVAS_SIDE_PX)
  const hook = renderHook(() =>
    usePlanHover({
      graph,
      selectedIds,
      tool: 'select',
      viewport: VIEWPORT,
      hiddenNodeIds,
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
    expect(
      hoverAt(OVER_THE_DECK, { selectedIds: new Set([`porch:${porch.element.id}`]) }),
    ).toBeUndefined()
  })

  describe('with nodes the plan does not draw', () => {
    const roofGraph = sceneGraph({ elements: { roof: [roof] } })
    const roofHidden = new Set([roof.id])

    it('names the roof at its eave while its lines are drawn', () => {
      expect(hoverAt(OVER_THE_SOUTH_EAVE, { graph: roofGraph })).toBe(roof.id)
    })

    it('names nothing at the eave of a roof whose lines are hidden', () => {
      expect(
        hoverAt(OVER_THE_SOUTH_EAVE, { graph: roofGraph, hiddenNodeIds: roofHidden }),
      ).toBeUndefined()
    })

    it('names the room under the eave of a roof whose lines are hidden', () => {
      const graph = sceneGraph({ rooms: [roomUnderTheEave], elements: { roof: [roof] } })

      expect(hoverAt(OVER_THE_SOUTH_EAVE, { graph, hiddenNodeIds: roofHidden })).toBe('room:a')
    })

    it('names a dimension while the dimensions are drawn', () => {
      const graph = sceneGraph({ dimensions: [dimension] })

      expect(hoverAt(OVER_THE_DIMENSION, { graph })).toBe('dimension:d1')
    })

    it('names nothing over a dimension that is hidden', () => {
      const graph = sceneGraph({ dimensions: [dimension] })

      expect(
        hoverAt(OVER_THE_DIMENSION, { graph, hiddenNodeIds: new Set(['dimension:d1']) }),
      ).toBeUndefined()
    })
  })
})
