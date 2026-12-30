import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from 'react'
import type { SceneGraph } from '../../core'
import { useAssetCache, useEditorSession, useSceneGraph, type EditorSession } from '../../bridge'
import { useNotifications } from '../design-system'
import { useActiveTool, type ToolId } from '../tools/active-tool-context'
import type { DrawableUnderlay } from './draw-underlay'
import { NO_KNOWN_DISTANCE } from './known-distance'
import type { NotifyUser } from './notify-user'
import { useLoadImage } from './use-load-underlay-image'
import { useResolveUnderlaysOnOpen } from './use-resolve-underlays'
import { useUnderlayImageNotice } from './use-underlay-image-notice'
import { IDLE_CALIBRATION_TOOL } from './calibration-tool'
import { useCalibrationArming, type CalibrationArming } from './use-calibration-arming'
import {
  useCalibrationInteraction,
  type CalibrationInteraction,
} from './use-calibration-interaction'
import type { Viewport } from './viewport'

export { commitCalibration, type CalibrationCommit } from './use-calibration-interaction'

// The decoded-bitmap cache and the calibration arming live only in memory for
// the editing session. The underlay's source bytes are persisted through the
// AssetCache on load and re-decoded into this cache on open (ADR-0042), so a
// placed underlay survives a reload; the decoded bitmaps themselves are not
// persisted (they re-decode from the content-addressed bytes).
type BitmapCache = Map<string, ImageBitmap>

// Held by session and not by the provider: the Projects page unmounts the editor over an open
// project, and an image whose bytes could not be stored has no copy to decode again.
const bitmapsBySession = new WeakMap<EditorSession, BitmapCache>()

function bitmapsOf(session: EditorSession): BitmapCache {
  const kept = bitmapsBySession.get(session)
  if (kept !== undefined) {
    return kept
  }
  const bitmaps: BitmapCache = new Map()
  bitmapsBySession.set(session, bitmaps)
  return bitmaps
}

/** The arming, plus the two members the provider supplies around it. Extending
 *  rather than restating the arming fields keeps the provider's
 *  `{ loadImage, ...arming, resolveDrawables }` honest by construction. */
export interface UnderlayContextValue extends CalibrationArming {
  /** Open a file picker, decode the chosen image, cache it, and place it on the active floor. */
  loadImage: () => void
  /** Pair each underlay scene node on the floor with its cached bitmap; skip nodes whose bitmap is not yet decoded. */
  resolveDrawables: (graph: SceneGraph, floorId: string | undefined) => DrawableUnderlay[]
}

const NO_DRAWABLES: DrawableUnderlay[] = []

// A missing provider yields safe no-ops so a bare PlanView render (for example a
// story or an isolated test mount) does not throw; the editor shell always
// provides the real context.
const FALLBACK_VALUE: UnderlayContextValue = {
  loadImage: () => {},
  startCalibration: () => {},
  stopCalibration: () => {},
  armedUnderlayId: null,
  calibrationToolState: IDLE_CALIBRATION_TOOL,
  setCalibrationToolState: () => {},
  knownDistance: NO_KNOWN_DISTANCE,
  setKnownDistance: () => {},
  resolveDrawables: () => NO_DRAWABLES,
}

const UnderlayContext = createContext<UnderlayContextValue | null>(null)

export function useUnderlay(): UnderlayContextValue {
  return useContext(UnderlayContext) ?? FALLBACK_VALUE
}

// Pair each underlay node on the floor with its decoded bitmap; a node whose
// bitmap has not finished decoding is skipped so a half-loaded image never
// reaches drawImage.
function resolveDrawablesFrom(
  cache: BitmapCache,
  graph: SceneGraph,
  floorId: string | undefined,
): DrawableUnderlay[] {
  const drawables: DrawableUnderlay[] = []
  for (const node of graph.underlays) {
    if (node.floorId !== floorId) {
      continue
    }
    const image =
      node.source.kind === 'raster' ? cache.get(node.source.image.contentHash) : undefined
    if (image) {
      drawables.push({ node, image })
    }
  }
  // Reuse the shared empty array so a floor with no drawables yields a stable
  // reference, sparing the plan redraw an unrelated repaint.
  return drawables.length > 0 ? drawables : NO_DRAWABLES
}

export interface UnderlayProviderProps {
  children: ReactNode
}

export function UnderlayProvider({ children }: UnderlayProviderProps) {
  const session = useEditorSession()
  const { error } = useNotifications()
  const activeTool = useActiveTool()
  const assets = useAssetCache()
  const graph = useSceneGraph()
  // A plain map, not state: caching a decoded bitmap must not itself trigger a render.
  // On load the place-underlay dispatch drives the redraw; on resolve-on-open the
  // decode tick below drives it instead (no dispatch happens there).
  const cache = bitmapsOf(session)

  const loadImage = useLoadImage({ session, cache, assets, notify: error })
  const arming = useCalibrationArming(activeTool)
  const notifyImage = useUnderlayImageNotice()
  const decodeTick = useResolveUnderlaysOnOpen({ graph, assets, cache, notify: notifyImage })
  const resolveDrawables = useCallback(
    (sceneGraph: SceneGraph, floorId: string | undefined): DrawableUnderlay[] =>
      resolveDrawablesFrom(cache, sceneGraph, floorId),
    // decodeTick busts this memo when a resolve-on-open decode finishes, so a
    // fresh resolveDrawables re-reads the now-populated cache and the underlay
    // paints; cache is one map per session, so it changes this identity only with the session.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- decodeTick is the repaint signal
    [cache, decodeTick],
  )

  // arming is a stable memoized bundle of the CalibrationArming fields, so
  // spreading it keeps the value referentially stable across renders that do not
  // change arming, the loaded image, or the resolver. The type says which fields
  // those are, which is why this no longer names a count that can drift.
  const value = useMemo<UnderlayContextValue>(
    () => ({ loadImage, ...arming, resolveDrawables }),
    [loadImage, arming, resolveDrawables],
  )

  return createElement(UnderlayContext.Provider, { value }, children)
}

export interface PlanUnderlayLayerDeps {
  session: EditorSession
  graph: SceneGraph
  tool: ToolId
  viewport: Viewport
  // The floor whose underlays are shown (the active floor); null before any floor
  // is selected.
  activeFloorId: string | null
  notify: NotifyUser
}

export interface PlanUnderlayLayer {
  underlays: readonly DrawableUnderlay[]
  calibration: CalibrationInteraction
}

/**
 * The plan-view facing facade: resolves the active floor's drawable underlays
 * from the in-memory bitmap cache and wires the calibration pointer interaction.
 * Keeps the underlay layer's session/graph plumbing out of the canvas glue.
 */
export function usePlanUnderlayLayer(deps: PlanUnderlayLayerDeps): PlanUnderlayLayer {
  const { session, graph, tool, viewport, activeFloorId, notify } = deps
  const underlay = useUnderlay()
  const project = session.getProject()
  const floorId = activeFloorId ?? project.floors[0]?.id
  // resolveDrawablesFrom returns the shared empty array when the floor has no
  // drawable underlays, so this stays referentially stable across renders in the
  // common no-underlay case and the plan redraw skips them.
  const underlays = underlay.resolveDrawables(graph, floorId)
  const calibration = useCalibrationInteraction({
    session,
    graph,
    tool,
    viewport,
    units: project.meta.units,
    underlay,
    notify,
  })
  return { underlays, calibration }
}
