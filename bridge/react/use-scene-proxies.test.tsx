import { describe, it, expect, afterEach } from 'vitest'
import { render, cleanup, waitFor } from '@testing-library/react'
import { useEffect } from 'react'
import { BUILTIN_ELEMENT_KINDS } from '../../core'
import type {
  ElementSceneNode,
  FurnitureSceneNode,
  LibraryItem,
  RoomSceneNode,
  SceneGraph,
  WallSceneNode,
} from '../../core'
import type { AssetSource } from '../../session/testing'
import { AssetRegistry } from '../../session/testing'
import { entityScreenPositions } from '../../engine'
import { PerspectiveCamera, sceneOnce } from '../../engine/testing'
import { createSelectionStore } from '../selection/selection-store'
import { AssetRegistryProvider } from './asset-registry-context'
import { SelectionProvider } from './selection-provider'
import { useSceneProxies } from './use-scene-proxies'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

afterEach(cleanup)

const FURNITURE_ID = 'furniture:unnamed-armchair'

// A single unnamed furniture piece referencing a catalog asset by content hash, the same
// minimal shape the entity-labels fixtures use since only `id` and `assetRef` drive
// this test.
function furnitureFromCatalog(id: string, contentHash: string): FurnitureSceneNode {
  return sceneNode<FurnitureSceneNode>({
    id,
    kind: 'furniture',
    floorId: 'demo',
    footprintCorners: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 1 },
    ],
    elevationZ: 0,
    height: 800,
    assetRef: { scope: 'project', contentHash },
  })
}

const graph: SceneGraph = sceneGraph({
  nodes: [{ id: 'floor:demo', kind: 'floor', name: 'Demo', elevation: 0 }],
  walls: [],
  rooms: [],
  underlays: [],
  openings: [],
  dimensions: [],
  stairs: [],
  furniture: [furnitureFromCatalog(FURNITURE_ID, 'hash-armchair')],
})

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

// Reports the hook's proxies on every render and injects one fixed screen position, so
// a test can observe the joined proxy label settle from its positional fallback to the
// catalog name once the registry's list() resolves.
function SceneProxiesProbe({
  onProxies,
}: {
  onProxies: (proxies: { id: string; x: number; y: number; label: string }[]) => void
}) {
  const { proxies, setPositions } = useSceneProxies(graph, BUILTIN_ELEMENT_KINDS)
  onProxies(proxies)
  useEffect(() => {
    setPositions([{ id: FURNITURE_ID, x: 5, y: 6 }])
  }, [setPositions])
  return null
}

describe('useSceneProxies', () => {
  it('joins injected screen positions with catalog-resolved labels', async () => {
    const stubSource: AssetSource = {
      id: 'stub-source',
      read: async () => undefined,
      list: async () => [libraryItem('hash-armchair', 'Wingback Armchair')],
    }
    const registry = new AssetRegistry([{ kind: 'project', source: stubSource }])
    const store = createSelectionStore()

    let captured: { id: string; x: number; y: number; label: string }[] = []
    render(
      <SelectionProvider store={store}>
        <AssetRegistryProvider registry={registry}>
          <SceneProxiesProbe
            onProxies={(proxies) => {
              captured = proxies
            }}
          />
        </AssetRegistryProvider>
      </SelectionProvider>,
    )

    // Before the registry's list() resolves, the joined proxy still carries the
    // positional fallback label.
    expect(captured.find((proxy) => proxy.id === FURNITURE_ID)?.label).toBe('Furniture 1')

    await waitFor(() =>
      expect(captured.find((proxy) => proxy.id === FURNITURE_ID)?.label).toBe(
        'Wingback Armchair 1',
      ),
    )
  })
})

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
  const pieceGraph: SceneGraph = sceneGraph({ nodes: graph.nodes, furniture: [piece] })
  const { root } = sceneOnce(pieceGraph)
  const center = { x: PIECE_SIDE / 2, y: PIECE_HEIGHT / 2, z: -PIECE_SIDE / 2 }
  const camera = new PerspectiveCamera(50, 1, 1, 100000)
  camera.position.set(center.x, center.y + PIECE_SIDE, PIECE_SIDE * 3)
  camera.lookAt(center.x, center.y, center.z)
  camera.updateMatrixWorld(true)
  camera.updateProjectionMatrix()
  return { pieceGraph, positions: entityScreenPositions(root, camera, VIEWPORT) }
}

function ScenePositionsProbe({
  scene,
  onProxies,
}: {
  scene: ReturnType<typeof positionsOfScene>
  onProxies: (proxies: { id: string; label: string }[]) => void
}) {
  const { proxies, setPositions } = useSceneProxies(scene.pieceGraph, BUILTIN_ELEMENT_KINDS)
  onProxies(proxies.map(({ id, label }) => ({ id, label })))
  useEffect(() => {
    setPositions(scene.positions)
  }, [scene, setPositions])
  return null
}

function proxiesOfScene(piece: FurnitureSceneNode): () => { id: string; label: string }[] {
  let captured: { id: string; label: string }[] = []
  render(
    <SelectionProvider store={createSelectionStore()}>
      <AssetRegistryProvider registry={new AssetRegistry([])}>
        <ScenePositionsProbe
          scene={positionsOfScene(piece)}
          onProxies={(proxies) => {
            captured = proxies
          }}
        />
      </AssetRegistryProvider>
    </SelectionProvider>,
  )
  return () => captured
}

describe('useSceneProxies for furniture the engine names by its element key', () => {
  it('labels the 3D proxy of a named piece with its name', async () => {
    const proxies = proxiesOfScene(pieceNode('furniture:f1', 'Reading chair'))

    await waitFor(() => expect(proxies()).toEqual([{ id: 'furniture:f1', label: 'Reading chair' }]))
  })

  it('labels the 3D proxy of an unnamed piece by its position, not its id', async () => {
    const proxies = proxiesOfScene(pieceNode('furniture:f1'))

    await waitFor(() => expect(proxies()).toEqual([{ id: 'furniture:f1', label: 'Furniture 1' }]))
  })
})

// A node that carries only what labeling reads: its element, its floor, and a name when given.
function bareNode<Node extends ElementSceneNode>(
  kind: string,
  id: string,
  extra: { name?: string } = {},
): Node {
  return { id: `${kind}:${id}`, kind, element: { kind, id }, floorId: 'demo', ...extra } as Node
}

const HOUSE: SceneGraph = sceneGraph({
  walls: [bareNode<WallSceneNode>('wall', 'w1')],
  rooms: [bareNode<RoomSceneNode>('room', 'r1', { name: 'Kitchen' })],
  furniture: [furnitureFromCatalog('furniture:f1', 'hash-armchair')],
  elements: {
    chimney: [
      { ...bareNode('chimney', 's1'), id: 'chimney:s1:demo' },
      { ...bareNode('chimney', 's1'), id: 'chimney:s1:upper', floorId: 'upper' },
    ],
    roof: [bareNode('roof', 'rf1')],
    porch: [bareNode('porch', 'p1', { name: 'Front porch' })],
  },
})

function ElementLabelsProbe({
  houseGraph,
  ids,
  onLabels,
}: {
  houseGraph: SceneGraph
  ids: readonly string[]
  onLabels: (labels: ReadonlyMap<string, string>) => void
}) {
  const { proxies, setPositions } = useSceneProxies(houseGraph, BUILTIN_ELEMENT_KINDS)
  onLabels(new Map(proxies.map(({ id, label }) => [id, label])))
  useEffect(() => {
    setPositions(ids.map((id, index) => ({ id, x: index, y: index })))
  }, [ids, setPositions])
  return null
}

function labelsOf(
  houseGraph: SceneGraph,
  ids: readonly string[],
): () => ReadonlyMap<string, string> {
  let captured: ReadonlyMap<string, string> = new Map()
  render(
    <SelectionProvider store={createSelectionStore()}>
      <AssetRegistryProvider registry={new AssetRegistry([])}>
        <ElementLabelsProbe
          houseGraph={houseGraph}
          ids={ids}
          onLabels={(labels) => {
            captured = labels
          }}
        />
      </AssetRegistryProvider>
    </SelectionProvider>,
  )
  return () => captured
}

describe('useSceneProxies labels from the element kinds', () => {
  it('labels the proxies of a stack, a roof, and a named porch by their kinds', async () => {
    const labels = labelsOf(HOUSE, ['chimney:s1', 'roof:rf1', 'porch:p1'])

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
    const labels = labelsOf(HOUSE, ['room:r1', 'wall:w1'])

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
    let captured: ReadonlyMap<string, string> = new Map()
    render(
      <SelectionProvider store={createSelectionStore()}>
        <AssetRegistryProvider registry={registry}>
          <ElementLabelsProbe
            houseGraph={HOUSE}
            ids={['furniture:f1']}
            onLabels={(labels) => {
              captured = labels
            }}
          />
        </AssetRegistryProvider>
      </SelectionProvider>,
    )

    await waitFor(() =>
      expect(captured).toEqual(new Map([['furniture:f1', 'Wingback Armchair 1']])),
    )
  })

  it('keeps the id as the label of a position that no element carries', async () => {
    const labels = labelsOf(HOUSE, ['mystery:m1'])

    await waitFor(() => expect(labels()).toEqual(new Map([['mystery:m1', 'mystery:m1']])))
  })
})
