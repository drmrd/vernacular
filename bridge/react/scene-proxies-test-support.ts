import { renderHook } from '@testing-library/react'
import { createElement, useEffect, type ReactNode } from 'react'
import { BUILTIN_ELEMENT_KINDS } from '../../core'
import type {
  ElementSceneNode,
  FurnitureSceneNode,
  RoomSceneNode,
  SceneGraph,
  WallSceneNode,
} from '../../core'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'
import type { EntityScreenPosition } from '../../engine'
import type { EditorSession } from '../../session'
import { AssetRegistry } from '../../session/testing'
import { createSelectionStore } from '../selection/selection-store'
import { AssetRegistryProvider } from './asset-registry-context'
import { EditorSessionProvider } from './editor-session-provider'
import { SelectionProvider } from './selection-provider'
import { useSceneProxies } from './use-scene-proxies'

type SceneProxy = ReturnType<typeof useSceneProxies>['proxies'][number]

// A furniture piece referencing a catalog asset by content hash, with the minimal shape
// the label tests need since only `id` and `assetRef` drive them.
export function furnitureFromCatalog(id: string, contentHash: string): FurnitureSceneNode {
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

// A node that carries only what labeling reads: its element, its floor, and a name when given.
export function bareNode<Node extends ElementSceneNode>(
  kind: string,
  id: string,
  extra: { name?: string } = {},
): Node {
  return { id: `${kind}:${id}`, kind, element: { kind, id }, floorId: 'demo', ...extra } as Node
}

export const HOUSE: SceneGraph = sceneGraph({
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

// A stand-in session that holds one graph: the part of a session the proxies read.
export function sessionHolding(graph: SceneGraph): EditorSession {
  return {
    subscribe: () => () => {},
    getSceneGraph: () => graph,
  } as unknown as EditorSession
}

// The proxies at `positions` for the graph a session holds, read live.
export function proxiesOfSession(
  session: EditorSession,
  positions: readonly EntityScreenPosition[],
  registry: AssetRegistry = new AssetRegistry([]),
): () => readonly SceneProxy[] {
  function withProviders({ children }: { children: ReactNode }) {
    const registryProvider = createElement(AssetRegistryProvider, { registry, children })
    const selectionProvider = createElement(SelectionProvider, {
      store: createSelectionStore(),
      children: registryProvider,
    })
    return createElement(EditorSessionProvider, { session, children: selectionProvider })
  }
  const { result } = renderHook(
    ({ shown }: { shown: readonly EntityScreenPosition[] }) => {
      const { proxies, setPositions } = useSceneProxies(BUILTIN_ELEMENT_KINDS)
      useEffect(() => {
        setPositions([...shown])
      }, [shown, setPositions])
      return proxies
    },
    { wrapper: withProviders, initialProps: { shown: positions } },
  )
  return () => result.current
}

// The labels of the proxies at `positions` for the graph a session holds, read live.
export function labelsOfSession(
  session: EditorSession,
  positions: readonly EntityScreenPosition[],
  registry: AssetRegistry = new AssetRegistry([]),
): () => ReadonlyMap<string, string> {
  const proxies = proxiesOfSession(session, positions, registry)
  return () => new Map(proxies().map(({ id, label }) => [id, label]))
}

// The labels of the proxies at `positions` for a fixed graph, read live.
export function labelsOf(
  graph: SceneGraph,
  positions: readonly EntityScreenPosition[],
  registry: AssetRegistry = new AssetRegistry([]),
): () => ReadonlyMap<string, string> {
  return labelsOfSession(sessionHolding(graph), positions, registry)
}

// Positions for the given ids, spread along the diagonal; labeling only reads the ids.
export function positionsOfIds(ids: readonly string[]): EntityScreenPosition[] {
  return ids.map((id, index) => ({ id, x: index, y: index }))
}
