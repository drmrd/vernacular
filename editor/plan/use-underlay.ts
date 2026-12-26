import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useMemo,
  useState,
  type PointerEvent,
  type ReactNode,
} from 'react'
import {
  applyCalibration,
  calibrateUnderlay,
  calibrationScale,
  distance,
  isUnderlayScale,
  parseLength,
  UNDERLAY_NODE_PREFIX,
  type AssumedUnit,
  type Point,
  type SceneGraph,
  type UnderlayPlacement,
  type UnderlaySceneNode,
  type UnitSystem,
} from '../../core'
import { useAssetCache, useEditorSession, useSceneGraph, type EditorSession } from '../../bridge'
import { useNotifications } from '../design-system'
import { useActiveTool, type ToolId } from '../tools/active-tool-context'
import { DEFAULT_ENTRY_UNIT } from './default-entry-unit'
import { eventToWorld } from './plan-pointer'
import type { PreviewSegment } from './draw-plan'
import type { DrawableUnderlay } from './draw-underlay'
import type { NotifyUser } from './notify-user'
import { useLoadImage } from './use-load-underlay-image'
import { useResolveUnderlaysOnOpen } from './use-resolve-underlays'
import { useUnderlayImageNotice } from './use-underlay-image-notice'
import {
  advanceCalibrationTool,
  calibrationPreviewSegment,
  IDLE_CALIBRATION_TOOL,
} from './calibration-tool'
import { useCalibrationArming, type CalibrationArming } from './use-calibration-arming'
import type { Viewport } from './viewport'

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
  knownDistanceText: '',
  setKnownDistanceText: () => {},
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

// Convert a world point into the underlay's source-pixel space using its
// placement. Rotation is 0 this slice, so the map is a pure offset and scale.
function worldToPixel(world: Point, placement: UnderlayPlacement): Point {
  return {
    x: (world.x - placement.offset.x) / placement.millimetersPerPixel,
    y: (world.y - placement.offset.y) / placement.millimetersPerPixel,
  }
}

// Parse the typed distance to millimeters, assuming the project's base unit for a
// bare number. An empty or unparseable entry yields undefined so the caller drops
// the calibration; this try/catch is the only place that tolerance lives.
function parseKnownDistance(text: string, assumeUnit: AssumedUnit): number | undefined {
  const trimmed = text.trim()
  if (trimmed === '') {
    return undefined
  }
  try {
    return parseLength(trimmed, { assumeUnit })
  } catch {
    return undefined
  }
}

export interface CalibrationCommit {
  session: EditorSession
  graph: SceneGraph
  armedUnderlayId: string
  units: UnitSystem
  knownDistanceText: string
  notify: NotifyUser
}

// The reasons a calibration cannot complete, in the words the user reads.
const MISSING_UNDERLAY_MESSAGE =
  'The underlay being calibrated is no longer on this floor. Start the calibration again from the underlay menu.'
const MISSING_KNOWN_DISTANCE_MESSAGE =
  'Enter the known distance, such as 3 m, before the second click.'
const NO_SCALE_MESSAGE =
  'Click two different points on the underlay, with a known distance above 0.'

// The armed underlay's scene node, matched by its raw underlay id against the
// namespaced node id; null when the armed underlay is no longer present.
function armedUnderlayNode(graph: SceneGraph, armedUnderlayId: string): UnderlaySceneNode | null {
  const nodeId = `${UNDERLAY_NODE_PREFIX}${armedUnderlayId}`
  return graph.underlays.find((node) => node.id === nodeId) ?? null
}

/**
 * Complete a calibration: read the entered known distance, convert the measured
 * world segment to pixels, derive the new scale, and dispatch the calibrated
 * placement. Any cancel (no armed node, blank or unparseable entry, no usable scale) dispatches
 * nothing and reports why through notify, so the click never fails in silence.
 * Lives here so the plan-view canvas glue stays composition-only.
 * Returns whether a calibration was dispatched, so the caller can tell a
 * completed calibration from a cancelled one.
 */
export function commitCalibration(segment: PreviewSegment, commit: CalibrationCommit): boolean {
  const node = armedUnderlayNode(commit.graph, commit.armedUnderlayId)
  if (node === null) {
    commit.notify(MISSING_UNDERLAY_MESSAGE)
    return false
  }
  const knownMm = parseKnownDistance(commit.knownDistanceText, DEFAULT_ENTRY_UNIT[commit.units])
  if (knownMm === undefined) {
    commit.notify(MISSING_KNOWN_DISTANCE_MESSAGE)
    return false
  }
  const pixelStart = worldToPixel(segment.start, node.placement)
  const pixelEnd = worldToPixel(segment.end, node.placement)
  if (!isUnderlayScale(knownMm / distance(pixelStart, pixelEnd))) {
    commit.notify(NO_SCALE_MESSAGE)
    return false
  }
  const scale = calibrationScale({ start: pixelStart, end: pixelEnd }, knownMm)
  const next = applyCalibration(node.placement, scale)
  commit.session.dispatch(calibrateUnderlay(node.floorId, commit.armedUnderlayId, next))
  return true
}

export interface CalibrationInteractionDeps {
  session: EditorSession
  graph: SceneGraph
  tool: ToolId
  viewport: Viewport
  units: UnitSystem
  underlay: UnderlayContextValue
  notify: NotifyUser
}

export interface CalibrationInteraction {
  calibration: PreviewSegment | undefined
  onPointerDown: (event: PointerEvent<HTMLCanvasElement>) => void
  onPointerMove: (event: PointerEvent<HTMLCanvasElement>) => void
  onPointerLeave: () => void
}

// Advance the two-click tool on each calibrate-tool click and commit on the
// completing second click, which also disarms the underlay; other tools are
// inert here. A second click on the first point commits too, so the user hears
// why it gives no scale.
function applyCalibrationClick(world: Point, deps: CalibrationInteractionDeps): void {
  const { session, graph, units, underlay, notify } = deps
  const { armedUnderlayId, calibrationToolState } = underlay
  underlay.setCalibrationToolState(advanceCalibrationTool(calibrationToolState, world).state)
  if (calibrationToolState.phase === 'measuring' && armedUnderlayId !== null) {
    const measured = { start: calibrationToolState.start, end: world }
    const calibrated = commitCalibration(measured, {
      session,
      graph,
      armedUnderlayId,
      units,
      knownDistanceText: underlay.knownDistanceText,
      notify,
    })
    if (calibrated) {
      underlay.stopCalibration()
    }
  }
}

/** Drives the two-click calibration measurement; inert unless the calibrate tool is active. */
function useCalibrationInteraction(deps: CalibrationInteractionDeps): CalibrationInteraction {
  const { tool, viewport, underlay } = deps
  const [pointer, setPointer] = useState<Point | null>(null)

  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLCanvasElement>) => {
      if (tool === 'calibrate') {
        applyCalibrationClick(eventToWorld(event, viewport), deps)
      }
    },
    [tool, viewport, deps],
  )

  const onPointerMove = useCallback(
    (event: PointerEvent<HTMLCanvasElement>) => {
      if (tool === 'calibrate') {
        setPointer(eventToWorld(event, viewport))
      }
    },
    [tool, viewport],
  )

  const onPointerLeave = useCallback(() => setPointer(null), [])

  const calibration =
    tool === 'calibrate' && pointer
      ? calibrationPreviewSegment(underlay.calibrationToolState, pointer)
      : undefined

  return { calibration, onPointerDown, onPointerMove, onPointerLeave }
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
