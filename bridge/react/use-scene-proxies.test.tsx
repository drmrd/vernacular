import { describe, it, expect, afterEach } from 'vitest'
import { render, cleanup, waitFor, act } from '@testing-library/react'
import { BUILTIN_ELEMENT_KINDS } from '../../core'
import type { FurnitureSceneNode, LibraryItem, SceneGraph } from '../../core'
import { AssetRegistry } from '../../session/testing'
import { entityScreenPositions } from '../../engine'
import { PerspectiveCamera, sceneOnce } from '../../engine/testing'
import { createSelectionStore, type SelectionStore } from '../selection/selection-store'
import { AssetRegistryProvider } from './asset-registry-context'
import { EditorSessionProvider } from './editor-session-provider'
import { SelectionProvider } from './selection-provider'
import {
  HOUSE,
  furnitureFromCatalog,
  labelsOf,
  positionsOfIds,
  sessionHolding,
} from './scene-proxies-test-support'
import { useSceneProxies } from './use-scene-proxies'
import { sceneGraph } from '../../core/scene/scene-node-test-support'

afterEach(cleanup)

// A minimal library item for a stubbed asset source, the same shape the catalog names
// hook tests use, keyed by the content hash the hook resolves against.
function libraryItem(contentHash: string, name: string): LibraryItem {
  return {
    reference: { scope: 'project', contentHash },
    name,
    kind: 'furniture',
    categories: [],
    eras: [],
    footprint: { width: 600, depth: 600 },
    height: 900,
  }
}

const PIECE_SIDE = 1000
const PIECE_HEIGHT = 800
const VIEWPORT = { width: 320, height: 320 }

function pieceNode(id: string, name?: string): FurnitureSceneNode {
  const piece = furnitureFromCatalog(id, 'hash-unknown')
  return {
    ...piece,
    footprintCorners: [
      { x: 0, y: 0 },
      { x: PIECE_SIDE, y: 0 },
      { x: PIECE_SIDE, y: PIECE_SIDE },
      { x: 0, y: PIECE_SIDE },
    ],
    height: PIECE_HEIGHT,
    ...(name !== undefined && { name }),
  }
}

// The positions the engine itself reports for a piece the camera faces, the way the
// projector feeds the proxies, so their ids are whatever the built scene calls the piece.
function positionsOfScene(piece: FurnitureSceneNode) {
  const pieceGraph: SceneGraph = sceneGraph({
    nodes: [{ id: 'floor:demo', kind: 'floor', name: 'Demo', elevation: 0 }],
    furniture: [piece],
  })
  const { root } = sceneOnce(pieceGraph)
  const center = { x: PIECE_SIDE / 2, y: PIECE_HEIGHT / 2, z: -PIECE_SIDE / 2 }
  const camera = new PerspectiveCamera(50, 1, 1, 100000)
  camera.position.set(center.x, center.y + PIECE_SIDE, PIECE_SIDE * 3)
  camera.lookAt(center.x, center.y, center.z)
  camera.updateMatrixWorld(true)
  camera.updateProjectionMatrix()
  return { pieceGraph, positions: entityScreenPositions(root, camera, VIEWPORT) }
}

describe('useSceneProxies for furniture the engine names by its element key', () => {
  it('labels the 3D proxy of a named piece with its name', async () => {
    const piece = pieceNode('furniture:f1', 'Reading chair')
    const { pieceGraph, positions } = positionsOfScene(piece)
    const labels = labelsOf(pieceGraph, positions)

    await waitFor(() => expect(labels()).toEqual(new Map([['furniture:f1', 'Reading chair']])))
  })

  it('labels the 3D proxy of an unnamed piece by its position, not its id', async () => {
    const { pieceGraph, positions } = positionsOfScene(pieceNode('furniture:f1'))
    const labels = labelsOf(pieceGraph, positions)

    await waitFor(() => expect(labels()).toEqual(new Map([['furniture:f1', 'Furniture 1']])))
  })
})

describe('useSceneProxies labels from the element kinds', () => {
  it('labels the proxies of a stack, a roof, and a named porch by their kinds', async () => {
    const labels = labelsOf(HOUSE, positionsOfIds(['chimney:s1', 'roof:rf1', 'porch:p1']))

    await waitFor(() =>
      expect(labels()).toEqual(
        new Map([
          ['chimney:s1', 'Chimney 1'],
          ['roof:rf1', 'Roof 1'],
          ['porch:p1', 'Front porch'],
        ]),
      ),
    )
  })

  it('labels a named room by its name and a wall by its number', async () => {
    const labels = labelsOf(HOUSE, positionsOfIds(['room:r1', 'wall:w1']))

    await waitFor(() =>
      expect(labels()).toEqual(
        new Map([
          ['room:r1', 'Room Kitchen'],
          ['wall:w1', 'Wall 1'],
        ]),
      ),
    )
  })

  it('labels an unnamed catalog piece by its catalog name and number', async () => {
    const registry = new AssetRegistry([
      {
        kind: 'project',
        source: {
          id: 'stub-source',
          read: async () => undefined,
          list: async () => [libraryItem('hash-armchair', 'Wingback Armchair')],
        },
      },
    ])
    const labels = labelsOf(HOUSE, positionsOfIds(['furniture:f1']), registry)

    // Before the registry's list() resolves, the label is the positional fallback.
    expect(labels()).toEqual(new Map([['furniture:f1', 'Furniture 1']]))

    await waitFor(() =>
      expect(labels()).toEqual(new Map([['furniture:f1', 'Wingback Armchair 1']])),
    )
  })

  it('gives no proxy to a position that no element carries', async () => {
    const labels = labelsOf(HOUSE, positionsOfIds(['mystery:m1', 'wall:w1']))

    await waitFor(() => expect(labels()).toEqual(new Map([['wall:w1', 'Wall 1']])))
  })

  it('gives no proxy to the node id of a floor beside the proxy of a wall', async () => {
    const labels = labelsOf(HOUSE, positionsOfIds(['floor:demo', 'wall:w1']))

    await waitFor(() => expect(labels()).toEqual(new Map([['wall:w1', 'Wall 1']])))
  })
})

function selectorOf(store: SelectionStore) {
  let onSelect: (id: string, additive: boolean) => void = () => {}
  function Probe() {
    onSelect = useSceneProxies(BUILTIN_ELEMENT_KINDS).onSelect
    return null
  }
  render(
    <EditorSessionProvider session={sessionHolding(HOUSE)}>
      <SelectionProvider store={store}>
        <AssetRegistryProvider registry={new AssetRegistry([])}>
          <Probe />
        </AssetRegistryProvider>
      </SelectionProvider>
    </EditorSessionProvider>,
  )
  return (id: string, additive: boolean) => act(() => onSelect(id, additive))
}

describe('useSceneProxies picks a proxy by element reference', () => {
  const chimney = { kind: 'chimney', id: 's1' }
  const roof = { kind: 'roof', id: 'rf1' }

  it('selects only the picked element on a plain select', () => {
    const store = createSelectionStore()
    const select = selectorOf(store)

    select('chimney:s1', false)
    select('roof:rf1', false)

    expect(store.getSelectedElements()).toEqual([roof])
  })

  it('adds an element on an additive select and removes it on a second one', () => {
    const store = createSelectionStore()
    const select = selectorOf(store)

    select('chimney:s1', false)
    select('roof:rf1', true)
    expect(store.isSelected(chimney) && store.isSelected(roof)).toBe(true)

    select('roof:rf1', true)
    expect(store.getSelectedElements()).toEqual([chimney])
  })

  it('leaves the selection unchanged for an id that is not an element key', () => {
    const store = createSelectionStore()
    const select = selectorOf(store)
    select('chimney:s1', false)

    select('not-an-element-key', false)
    select('not-an-element-key', true)

    expect(store.getSelectedElements()).toEqual([chimney])
  })
})
