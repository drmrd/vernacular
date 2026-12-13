import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactElement } from 'react'
import {
  DEFAULT_METRIC_PREFERENCES,
  elementKey,
  type LibraryItem,
  type SceneGraph,
} from '../../core'
import { sceneGraph } from '../../core/scene/scene-node-test-support'
import { AssetRegistry } from '../../session/testing'
import { AssetRegistryProvider, createSelectionStore, type SelectionStore } from '../../bridge'
import { PlanOverlay, type PlanOverlayProps } from './plan-overlay'
import {
  graphOfEveryKind,
  hipRoofNode,
  unnamedArmchairNode,
} from './overlay-element-fixtures-test-support'
import type { Viewport } from './viewport'
import { elementRefOf } from '../../core/elements/element-ref-test-support'

const VIEWPORT: Viewport = { scale: 1, offset: { x: 0, y: 0 } }
const NOTHING_SELECTED: ReadonlySet<string> = new Set()
const ROOF_KEY = elementKey(hipRoofNode().element)

function overlayOf(
  layer: PlanOverlayProps['layer'],
  selection: SelectionStore,
  graph: SceneGraph,
): ReactElement {
  return (
    <PlanOverlay
      viewport={VIEWPORT}
      graph={graph}
      buildingGraph={graph}
      hiddenNodeIds={new Set()}
      selectedIds={NOTHING_SELECTED}
      selection={selection}
      preferences={DEFAULT_METRIC_PREFERENCES}
      snap={null}
      tool="select"
      layer={layer}
    />
  )
}

function renderOverlay(
  layer: PlanOverlayProps['layer'],
  selection: SelectionStore = createSelectionStore(),
  graph: SceneGraph = graphOfEveryKind(),
): void {
  render(overlayOf(layer, selection, graph))
}

function pressOnRoofProxy(init: { key: string; shiftKey?: boolean }): void {
  const proxy = screen.getByRole('option', { name: 'Roof 1' })
  proxy.focus()
  fireEvent.keyDown(proxy, init)
}

afterEach(cleanup)

describe('PlanOverlay proxies for every element kind', () => {
  it('exposes one proxy for each element of every kind on the "all" layer', () => {
    renderOverlay('all')

    expect(
      screen.getAllByRole('option').map((option) => option.getAttribute('aria-label')),
    ).toEqual([
      'Wall 1, 3.00 m',
      'Room Kitchen, 12 m²',
      'Double Hung Window 1, 90.0 cm wide',
      'Dimension 1, 2.50 m',
      'Straight Stair 1',
      'Reading Nook Chair',
      'Underlay 1',
      'Chimney 1',
      'Roof 1',
      'Front porch',
    ])
  })

  it('keeps the stack, the roof, the porch, and the stair reachable on the "walls" layer', () => {
    renderOverlay('walls')

    for (const name of ['Chimney 1', 'Roof 1', 'Front porch', 'Straight Stair 1']) {
      expect(screen.getByRole('option', { name })).toBeInTheDocument()
    }
    expect(screen.queryByRole('option', { name: 'Reading Nook Chair' })).not.toBeInTheDocument()
  })
})

describe('PlanOverlay with nothing selectable on the floor', () => {
  it('renders no entity list when the drawn floor has no elements', () => {
    renderOverlay('all', createSelectionStore(), sceneGraph())

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })
})

describe('PlanOverlay roof proxy keyboard selection', () => {
  it.each(['Enter', ' '])('selects the roof when %j is pressed on its proxy', (key) => {
    const selection = createSelectionStore()
    renderOverlay('all', selection)

    pressOnRoofProxy({ key })

    expect([...selection.getSelectedIds()]).toEqual([ROOF_KEY])
  })

  it('toggles the roof into and out of the selection when Shift is held', () => {
    const selection = createSelectionStore()
    selection.select(elementRefOf('wall:w1'))
    renderOverlay('all', selection)

    pressOnRoofProxy({ key: 'Enter', shiftKey: true })
    expect([...selection.getSelectedIds()].sort()).toEqual([ROOF_KEY, 'wall:w1'].sort())

    pressOnRoofProxy({ key: 'Enter', shiftKey: true })
    expect([...selection.getSelectedIds()]).toEqual(['wall:w1'])
  })
})

describe('PlanOverlay proxy for an unnamed catalog furniture piece', () => {
  it('names the proxy by its catalog name, as the 3D view does', async () => {
    const unnamed = unnamedArmchairNode()
    const catalogItem: LibraryItem = {
      reference: unnamed.assetRef,
      name: 'Wingback Armchair',
      kind: 'furniture',
      categories: [],
      eras: [],
      footprint: { width: 600, depth: 600 },
      height: 900,
    }
    const registry = new AssetRegistry([
      {
        kind: 'user',
        source: { id: 'stub-source', read: async () => undefined, list: async () => [catalogItem] },
      },
    ])
    const graph = sceneGraph({ furniture: [unnamed] })

    render(
      <AssetRegistryProvider registry={registry}>
        {overlayOf('all', createSelectionStore(), graph)}
      </AssetRegistryProvider>,
    )

    expect(await screen.findByRole('option', { name: /^Wingback Armchair/ })).toBeInTheDocument()
  })
})
