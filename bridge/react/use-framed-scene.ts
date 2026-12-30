import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from 'react'

import type { SceneGraph } from '../../core'

import { useAssetRegistry } from './asset-registry-context'
import { edgeOverlayDrawn, useViewStyle } from './environment-session-context'
import type { FramedScene } from '../../engine'
import type { SceneRoot, SceneView, SceneViewInput } from '../../engine'
import { sceneSessionToggle, useSceneSessionStoreOrLocal } from './scene-session-context'
import { paintAssignments, type SurfaceTextureStatus } from './surface-images'
import type { TextureStatus } from './texture-cache'
import type { BuildingViewState } from './use-building-view-state'
import { useFurnitureModelCache } from './use-furniture-model-cache'
import { useGroundGrass } from './use-ground-grass'
import type { RetireTexture } from './use-ground-texture'
import { useOwnedSceneView } from './use-owned-scene-view'
import { useProjectFinishRegions } from './use-project-finish-regions'
import { useProjectPaint } from './use-project-paint'
import { useSurfaceTextures } from './use-surface-textures'
import { useShownSceneGraph } from './use-view-scene-graph'

/** The surface-edge overlay setting together with the toggle that flips it. */
export interface EdgeOverlayState {
  edgeOverlay: boolean
  toggleEdgeOverlay: () => void
}

/**
 * Per-view surface-edge overlay session state, never in the model or undo. The setting lives in
 * the scene session store, so it survives the preview subtree's unmount when the view mode
 * changes (ADR-0170). Off by default in Orbit (ADR-0132). It is the user's choice, which the
 * toolbar toggle shows; drafting draws the overlay regardless (`edgeOverlayDrawn`).
 */
export function useEdgeOverlay(): EdgeOverlayState {
  const store = useSceneSessionStoreOrLocal()
  const session = useSyncExternalStore(store.subscribe, store.getSceneSession)
  const toggleEdgeOverlay = useMemo(() => sceneSessionToggle(store, 'edgeOverlay'), [store])
  return { edgeOverlay: session.edgeOverlay, toggleEdgeOverlay }
}

/**
 * What waits to be freed and whether the renderer's React root draws a scene now. React Three
 * Fiber commits the Canvas children in its own React root, at least one task after react-dom
 * commits, and the frame loop keeps drawing the replaced scene root until then. So while a scene
 * is attached, retired resources are freed only when that root reports the new scene.
 */
interface SceneReleaseState {
  pendingTextureDisposals: Set<() => void>
  attachedScene: FramedScene | undefined
  viewDisposed: boolean
}

function freeRetiredTextures(state: SceneReleaseState) {
  for (const free of state.pendingTextureDisposals) free()
  state.pendingTextureDisposals.clear()
}

// The release rule: what the view replaced, an edge overlay flip included, is freed once `scene`
// is the latest scene the view shows and is the one drawn or nothing draws; every retired texture
// (ground or surface) is freed then too. A disposed view shows no scene, so there is nothing to
// compare or report.
function releaseReplaced(state: SceneReleaseState, view: SceneView, scene: FramedScene) {
  if (!state.viewDisposed && scene.root === view.root) view.frameDrawn()
  freeRetiredTextures(state)
}

// Once the view is disposed, every retired texture (ground or surface) is freed too.
function releaseAfterViewDisposed(state: SceneReleaseState) {
  state.viewDisposed = true
  freeRetiredTextures(state)
}

function retireTexture(state: SceneReleaseState, free: () => void) {
  state.pendingTextureDisposals.add(free)
}

function attachScene(state: SceneReleaseState, view: SceneView, scene: FramedScene): () => void {
  state.attachedScene = scene
  releaseReplaced(state, view, scene)
  return () => {
    state.attachedScene = undefined
  }
}

interface SceneViewLifetime {
  view: SceneView
  releaseState: RefObject<SceneReleaseState>
}

/**
 * One scene view for the hook's lifetime; it reuses an unchanged floor's built scene instead of
 * rebuilding on every edit (foundation spec 5.5), and builds every node again when the edge
 * overlay flips. Nothing is freed during render. On unmount the view and every retired texture
 * (ground or surface) are released a microtask later, and a StrictMode remount, which runs the
 * effect again at once, cancels that release. Activity hiding counts as an unmount here; see
 * useFramedScene.
 */
function useSceneViewLifetime(): SceneViewLifetime {
  const releaseState = useRef<SceneReleaseState>({
    pendingTextureDisposals: new Set(),
    attachedScene: undefined,
    viewDisposed: false,
  })
  const onDisposed = useCallback(() => releaseAfterViewDisposed(releaseState.current), [])
  const view = useOwnedSceneView(onDisposed)
  return { view, releaseState }
}

function useTextureRetire({ releaseState }: SceneViewLifetime): RetireTexture {
  return useCallback<RetireTexture>(
    (free) => retireTexture(releaseState.current, free),
    [releaseState],
  )
}

function drawsLatestOrNothing(state: SceneReleaseState, framed: FramedScene): boolean {
  return state.attachedScene === undefined || state.attachedScene === framed
}

/**
 * Frees what the update replaced, and every retired texture, once it is no longer
 * drawn: after commit when nothing draws (the renderer is loading, starting, or could not start,
 * or the hook runs without a Canvas) or the drawn scene is already the latest. Otherwise the
 * release waits for onSceneAttached, which the renderer's React root calls in the commit that
 * swaps the scene root. The effect has no dependency array because it must run on every commit:
 * a ground or surface texture swap retires a texture while `framed` stays the same.
 */
function useSceneRelease(
  { view, releaseState }: SceneViewLifetime,
  framed: FramedScene,
): (scene: FramedScene) => () => void {
  useEffect(() => {
    const state = releaseState.current
    if (drawsLatestOrNothing(state, framed)) {
      releaseReplaced(state, view, framed)
    }
  })
  return useCallback(
    (scene: FramedScene) => attachScene(releaseState.current, view, scene),
    [view, releaseState],
  )
}

/** The framed scene of each root the view has shown, so an update that keeps the root keeps it. */
type ShownScenes = WeakMap<SceneRoot, FramedScene>

/** Updates the view and reports the scene it then shows, root and extent together. */
function updatedScene(view: SceneView, input: SceneViewInput, shown: ShownScenes): FramedScene {
  view.update(input)
  const framed = shown.get(view.root) ?? { root: view.root, ...view.extent }
  shown.set(view.root, framed)
  return framed
}

/** The view's scene for `input`, the same framed scene while an update keeps the root. */
function useViewedScene(
  view: SceneView,
  input: SceneViewInput,
): { framed: FramedScene; sceneVersion: number } {
  const [shown] = useState<ShownScenes>(() => new WeakMap())
  const updates = useRef(0)
  const { graph, paint, images, finishRegions, models, ground, edgeOverlay, showRoof } = input
  return useMemo(() => {
    const framed = updatedScene(
      view,
      { graph, paint, images, finishRegions, models, ground, edgeOverlay, showRoof },
      shown,
    )
    updates.current += 1
    return { framed, sceneVersion: updates.current }
  }, [view, shown, graph, paint, images, finishRegions, models, ground, edgeOverlay, showRoof])
}

interface SceneTextures {
  texture: ReturnType<typeof useGroundGrass>
  surfaceTextures: ReturnType<typeof useSurfaceTextures>
}

/** The ground grass and the textures the paint names. */
function useSceneTextures(
  paint: ReturnType<typeof useProjectPaint>,
  retire: RetireTexture,
): SceneTextures {
  const texture = useGroundGrass(retire)
  const assignments = useMemo(() => paintAssignments(paint), [paint])
  const registry = useAssetRegistry()
  const surfaceTextures = useSurfaceTextures(assignments, registry, retire)
  return { texture, surfaceTextures }
}

/** The framed scene together with the session state that shapes it. */
export interface FramedSceneState {
  graph: SceneGraph
  buildingView: BuildingViewState
  /** The user's choice; drafting draws the overlay regardless. */
  edgeOverlay: boolean
  toggleEdgeOverlay: () => void
  framed: FramedScene
  /** Changes on every scene update, including one that keeps the same root; only inequality is meaningful. */
  sceneVersion: number
  /** Picks what lies under a pointer in the scene the view shows; the same across every update. */
  pick: SceneView['pick']
  /** Where an aim ray lands in the scene the view shows; the same across every update. */
  aim: SceneView['aim']
  modelsVersion: number
  /** Load status of the ground grass texture; the ground draws flat until it is 'ready'. */
  groundTexture: TextureStatus
  /** Load status of the textures the paint names; 'none' with no image finish. */
  surfaceTextures: SurfaceTextureStatus
  /**
   * Reports that the renderer's React root now draws `scene`; frees what it replaced. The
   * returned function reports that the root no longer draws it and frees nothing.
   */
  onSceneAttached: (scene: FramedScene) => () => void
}

/**
 * The framed-scene wiring for the live scene view: it subscribes to the live scene
 * graph, scopes it to the active floor or the whole building, joins the project's
 * paint and finish regions, each furniture instance's loaded model, and the paint's ready
 * images, and updates one scene view with the result. The edge-overlay toggle lives here because
 * the view builds the scene again when it flips.
 *
 * Not safe under Activity hiding: a hidden subtree runs the effect cleanup with no setup, so the
 * view is disposed while its scene can still be shown again. Unmount the view
 * instead of hiding it.
 */
export function useFramedScene(): FramedSceneState {
  const { graph, buildingView } = useShownSceneGraph()
  const paint = useProjectPaint()
  const finishRegions = useProjectFinishRegions()
  const { edgeOverlay, toggleEdgeOverlay } = useEdgeOverlay()
  const drawsEdgeOverlay = edgeOverlayDrawn(useViewStyle(), edgeOverlay)
  const lifetime = useSceneViewLifetime()
  const { view } = lifetime
  const models = useFurnitureModelCache(graph)
  const { texture, surfaceTextures } = useSceneTextures(paint, useTextureRetire(lifetime))
  const { framed, sceneVersion } = useViewedScene(view, {
    graph,
    paint,
    images: surfaceTextures.images,
    finishRegions,
    models: models.lookup,
    ground: texture.appearance,
    edgeOverlay: drawsEdgeOverlay,
    showRoof: buildingView.showRoof && buildingView.scope === 'building',
  })
  const onSceneAttached = useSceneRelease(lifetime, framed)
  return {
    graph,
    buildingView,
    edgeOverlay,
    toggleEdgeOverlay,
    framed,
    sceneVersion,
    pick: view.pick,
    aim: view.aim,
    modelsVersion: models.version,
    groundTexture: texture.status,
    surfaceTextures: surfaceTextures.status,
    onSceneAttached,
  }
}
