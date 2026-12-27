import { screen } from '@testing-library/react'
import { expect } from 'vitest'
import {
  linePath,
  DEFAULT_METRIC_PREFERENCES,
  type SceneGraph,
  type WallSceneNode,
} from '../../core'
import { createSelectionStore } from '../../bridge'
import { OpeningToolProvider } from './opening-tool-context'
import { PlanOverlay } from './plan-overlay'
import type { Viewport } from './viewport'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

/** Set-up of the tests of the plan list over walls that go and come. */

const VIEWPORT: Viewport = { scale: 1, offset: { x: 0, y: 0 } }
const MM_PER_METER = 1000

// A wall is told apart by its length, which its label keeps while its number changes.
function wall(length: number): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id: `wall:w${length}`,
    kind: 'wall',
    floorId: 'g',
    path: linePath({ x: 0, y: length }, { x: length, y: length }),
    thickness: 114,
  })
}

function graphOf(lengths: readonly number[]): SceneGraph {
  return sceneGraph({
    nodes: [],
    walls: lengths.map(wall),
    rooms: [],
    underlays: [],
    openings: [],
    dimensions: [],
    stairs: [],
    furniture: [],
  })
}

/** The overlay of a plan that holds one wall of each length, in millimeters and in this order. */
export function planOf(lengths: readonly number[]) {
  const graph = graphOf(lengths)
  return (
    <OpeningToolProvider>
      <PlanOverlay
        viewport={VIEWPORT}
        graph={graph}
        buildingGraph={graph}
        hiddenNodeIds={new Set()}
        selectedIds={new Set()}
        selection={createSelectionStore()}
        preferences={DEFAULT_METRIC_PREFERENCES}
        snap={null}
        tool="select"
        layer="all"
      />
    </OpeningToolProvider>
  )
}

/** The entry of the wall of this length. */
export function entry(length: number): HTMLElement {
  return screen.getByRole('option', {
    name: new RegExp(`, ${(length / MM_PER_METER).toFixed(2)} m$`),
  })
}

export function expectTheOnlyTabStop(length: number): void {
  const stops = screen.getAllByRole('option').filter((option) => option.tabIndex === 0)
  expect(stops).toEqual([entry(length)])
}
