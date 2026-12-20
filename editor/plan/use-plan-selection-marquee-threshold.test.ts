import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, renderHook } from '@testing-library/react'

import { createSelectionStore } from '../../bridge'
import { linePath, type WallSceneNode } from '../../core'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'
import { buildCanvas, dragMarquee } from './plan-selection-test-support'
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

// Every zoom from a whole-street view to a close-up of one joint.
const ZOOMS = [0.02, 1, 20]
const BELOW_THRESHOLD_PX = 3
const AT_THRESHOLD_PX = 4
// A screen point far from the wall at every zoom above.
const FAR_FROM_THE_WALL = { x: 3000, y: 3000 }

function selectionAfterShiftDrag(scale: number, travelPx: number): ReadonlySet<string> {
  const selection = createSelectionStore()
  selection.setSelection([{ kind: 'wall', id: 'a' }])
  const plan = renderHook(() =>
    usePlanSelection({
      graph: sceneGraph({ walls: [wall] }),
      selection,
      tool: 'select',
      viewport: { scale, offset: { x: 0, y: 4000 } },
      setViewport: () => {},
      hiddenNodeIds: new Set(),
    }),
  )
  const to = { x: FAR_FROM_THE_WALL.x + travelPx, y: FAR_FROM_THE_WALL.y }
  dragMarquee(plan, buildCanvas(), { from: FAR_FROM_THE_WALL, to })
  return selection.getSelectedIds()
}

describe.each(ZOOMS)(
  'a Shift drag across empty plan at a zoom of %s pixels to the millimeter',
  (scale) => {
    it('is a click, leaving the selection as it was, for 3 px of travel', () => {
      expect(selectionAfterShiftDrag(scale, BELOW_THRESHOLD_PX)).toEqual(new Set(['wall:a']))
    })

    it('is a marquee, replacing the selection with what it holds, for 4 px of travel', () => {
      expect(selectionAfterShiftDrag(scale, AT_THRESHOLD_PX)).toEqual(new Set())
    })
  },
)
