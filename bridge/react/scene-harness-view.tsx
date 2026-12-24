import { useThree } from '@react-three/fiber'
import { useCallback, useLayoutEffect, useMemo, useState } from 'react'
import {
  frontDirection,
  qualitySettingsFor,
  type Bounds3,
  type CameraPose,
  type ObservationInstant,
  type PlacementGhost,
  type PlanDirection,
  type QualityLevel,
  type QualitySettings,
  type Site,
  type SurfaceTreatment,
} from '../../core'
import { ADJACENT_ROOMS_CAMERA_POSE } from './adjacent-rooms-fixture'
import { useAssetRegistry } from './asset-registry-context'
import { BOX_GUTTER_CAMERA_POSE } from './box-gutter-harness-fixtures'
import { EVERY_ROOF_CAMERA_POSES } from './every-roof-harness-fixtures'
import { applyCameraPose, fitCameraToBounds } from './fit-camera'
import { edgeOverlayDrawn, viewStyleFor } from './environment-session-context'
import type { SceneView } from '../../engine'
import { HARNESS_FIXTURES, type HarnessScene } from './harness-fixtures'
import { useHarnessGround } from './harness-ground'
import { useHarnessPlacementGhost } from './harness-placement-ghost'
import {
  drawHarnessFrame,
  harnessReadyProps,
  type HarnessReadyFrame,
  type HarnessRenderer,
} from './scene-harness-ready-frame'
import {
  useHarnessRevisitRun,
  type HarnessRevisit,
  type ReadyFrameReport,
} from './scene-harness-revisit'
import { harnessStateKey } from './scene-harness-state-key'
import { SceneLighting } from './scene-lighting'
import { SceneRendererCanvas } from './scene-renderer-canvas'
import type { MemoryInfoRenderer } from './renderer-memory-attributes'
import { paintAssignments, type SurfaceTextureStatus } from './surface-images'
import type { TextureStatus } from './texture-cache'
import { ambientOcclusionActiveFor, useAmbientOcclusion } from './use-ambient-occlusion'
import { useGroundGrass } from './use-ground-grass'
import { useOwnedSceneView } from './use-owned-scene-view'
import { usePlacementGhostGroup } from './use-placement-ghost-group'
import { useSurfaceTextures } from './use-surface-textures'

// Re-exported so the fixtures' own module owns the geometry while every existing
// import path (the bridge index, and thus app/) keeps resolving HarnessScene here.
export type { HarnessScene }

// Deterministic fixture canvas size, pinned so the committed baseline is pixel-stable
// across runs and machines. Kept small to keep the baseline PNG lightweight.
const HARNESS_WIDTH = 320
const HARNESS_HEIGHT = 240

// An opaque clear color so the rendered frame is a real, non-transparent render rather
// than a blank alpha=0 canvas. It shows only when no backdrop is given: the drafting lighting
// provider's paper backdrop overrides it, since this attach commits before the lighting's
// layout effect runs.
const HARNESS_BACKGROUND = 0x1b2a3a

// The paint of a state that names none, held once so the memoized fixture build keeps its
// identity across re-renders instead of rebuilding the scene for a fresh empty object.
const NO_PAINT: Record<string, SurfaceTreatment> = {}

/**
 * How to place the harness camera before rendering: fit the scene `bounds` to the
 * pinned canvas, unless a state supplies its own `cameraOverride` pose (the
 * adjacent-rooms below-datum vantage), in which case snap to that pose instead.
 */
interface HarnessFraming {
  bounds: Bounds3 | null
  cameraOverride: CameraPose | undefined
  // Whether this state's static frame draws through the ambient-occlusion pass; false leaves
  // it on the plain gl.render draw, so schematic states render as before.
  ambientOcclusionActive: boolean
  // The placement ghost drawn beside the root before the ready frame, when the scene has one.
  ghost: PlacementGhost | undefined
}

// harnessReady: the lighting, the ambient occlusion, and the ground (ready with the grass on the
// plane, or failed) are settled, so the next draw is the ready frame; drawnReadyFrame: that
// frame was drawn in the renderer's animation loop.
interface HarnessReadiness {
  harnessReady: boolean
  drawnReadyFrame: HarnessReadyFrame | null
  handleLightingReady: () => void
  handleAmbientOcclusionSettled: () => void
  handleReadyFrameDrawn: (frame: HarnessReadyFrame, renderer: MemoryInfoRenderer) => void
}

// The status of the ground grass applied to the drawn root, and of the surface textures.
interface HarnessTextureStatuses {
  ground: TextureStatus
  surface: SurfaceTextureStatus
}

function StaticFrame({
  framing,
  readiness,
}: {
  framing: HarnessFraming
  readiness: HarnessReadiness
}) {
  const { harnessReady, handleAmbientOcclusionSettled, handleReadyFrameDrawn } = readiness
  const { bounds, cameraOverride, ambientOcclusionActive } = framing
  const { gl, scene, camera } = useThree()
  usePlacementGhostGroup(framing.ghost ?? null, framing.ghost !== undefined)
  const width = useThree((state) => state.size.width)
  const height = useThree((state) => state.size.height)
  // The same render seam the live view uses: when the ambient-occlusion pass is active the
  // frame draws through it, otherwise straight through gl.render, so a state without the
  // pass renders exactly as before. handleAmbientOcclusionSettled bubbles the
  // build's settlement up so the wrapper's ready gate waits for the installed pipeline.
  const renderFrame = useAmbientOcclusion(ambientOcclusionActive, handleAmbientOcclusionSettled)
  // The camera is placed in this layout effect. The draw runs in the renderer's next
  // animation-loop callback, because the renderer resets its counts and does its
  // once-in-a-frame work only there; the cleanup cancels a pending draw. With harnessReady true
  // a settle frame is drawn first, so one-time GPU work lands there, and the frame after it
  // reports itself as the ready frame.
  useLayoutEffect(() => {
    if (cameraOverride === undefined) fitCameraToBounds(camera, bounds, { width, height })
    else applyCameraPose(camera, cameraOverride)
    // gl is typed as the scene library's own renderer, which does not declare the
    // animation-loop accessors the WebGPU renderer has, hence the double cast.
    const renderer = gl as unknown as HarnessRenderer & MemoryInfoRenderer
    return drawHarnessFrame(
      renderer,
      () => renderFrame(gl, scene, camera),
      harnessReady ? (frame) => handleReadyFrameDrawn(frame, renderer) : undefined,
    )
  }, [
    renderFrame,
    gl,
    scene,
    camera,
    bounds,
    cameraOverride,
    width,
    height,
    harnessReady,
    handleReadyFrameDrawn,
  ])
  return null
}

/**
 * A canonical environment override for the harness: a site, an observation instant,
 * the realistic-lighting flag, and the optional cloud-cover fraction and color-check
 * flag that some named states set. Structurally matches the app layer's named
 * environment states without the bridge importing from app/.
 */
export interface HarnessEnvironment {
  site: Site
  observedAt: ObservationInstant
  realistic: boolean
  cloudCover?: number
  colorCheck?: boolean
  // The pose a named environment state supplies when the standing auto-frame would
  // not expose its subject (an interior view through a window). It structurally
  // matches the app layer's HarnessEnvironmentState.cameraPose without the bridge
  // importing from app/.
  cameraPose?: CameraPose
}

// The geometries whose subject does not show in the standing auto-frame, each with its own pose.
const GEOMETRY_CAMERA_POSES = new Map<HarnessScene, CameraPose>([
  ['adjacent-rooms', ADJACENT_ROOMS_CAMERA_POSE],
  ['box-gutter-house', BOX_GUTTER_CAMERA_POSE],
  ...EVERY_ROOF_CAMERA_POSES,
])

/**
 * The single place the harness camera is chosen. Precedence: a named environment
 * state's own `cameraPose` (an interior view through a window) wins; failing that, a
 * per-geometry override (the adjacent-rooms view of the shared slab underside from
 * below the floor datum, ADR-0150, the view down into a box gutter, or a view of one
 * side of the every-roof building); failing both, undefined, so the state auto-frames its own
 * bounds. Every other geometry frames its own bounds.
 */
// eslint-disable-next-line react-refresh/only-export-components -- the pure camera resolver ships beside the component that frames with it and this slice's test imports resolveHarnessCameraPose from ./scene-harness-view
export function resolveHarnessCameraPose(
  scene: HarnessScene,
  environment?: HarnessEnvironment,
): CameraPose | undefined {
  return environment?.cameraPose ?? GEOMETRY_CAMERA_POSES.get(scene)
}

// Forwards the canonical environment override, when present, so its site,
// observation instant, cloud cover, and color-check flag drive the realistic solar
// provider. Without one, SceneLighting's own drafting defaults apply (realistic
// off, no site), and a drafting state also takes the paper backdrop. The front comes from the
// fixture's own scene graph, the same input the live view gives the sun. The readiness callback
// bubbles up so the harness can render its captured frame only after asynchronous lighting (the
// lazy sky) has attached.
function HarnessLighting({
  bounds,
  front,
  environment,
  backdrop,
  qualitySettings,
  onReady,
}: {
  bounds: Bounds3 | null
  front: PlanDirection
  environment?: HarnessEnvironment | undefined
  backdrop: string | undefined
  qualitySettings: QualitySettings
  onReady: () => void
}) {
  return (
    <SceneLighting
      bounds={bounds}
      qualitySettings={qualitySettings}
      realistic={environment?.realistic}
      site={environment?.site}
      front={front}
      observedAt={environment?.observedAt}
      cloudCover={environment?.cloudCover}
      colorCheck={environment?.colorCheck}
      backdrop={backdrop}
      onReady={onReady}
    />
  )
}

/**
 * A deterministic, test-only three-dimensional render harness. It boots the same
 * scene-plus-lighting pipeline production uses against a fixed wall-shell fixture,
 * pins the canvas size, uses a fixed opaque background (the drafting paper where given), forces
 * the WebGL 2 backend, and renders a single static frame. The Playwright visual baseline
 * screenshots this canvas.
 * It is mounted only when the `?fixture=scene-harness` query parameter is present (see
 * the App), so a normal page load never reaches it.
 */
interface SceneHarnessViewProps {
  paint?: Record<string, SurfaceTreatment> | undefined
  scene?: HarnessScene | undefined
  environment?: HarnessEnvironment | undefined
  // The drafting paper color, handed to the lighting as its backdrop. The app supplies it because
  // the bridge does not read the editor's theme.
  backdrop?: string | undefined
  // Draws the scene's fixture, then another, then the first again, and reads the renderer's
  // memory counters before and after, before the harness reports ready.
  revisit?: HarnessRevisit | undefined
  // The quality level the harness renders at, full unless a spec asks for the plain one. The
  // harness never reads the device's backend, so a baseline does not depend on the machine.
  quality?: QualityLevel | undefined
  // The color of a scene's placement ghost. The app supplies it, as it supplies the backdrop.
  ghostColor?: string | undefined
}

// The framed pose as the Canvas camera props: the fitted position with the near and
// far planes the framing computed (ADR-0075).
function harnessCameraProps(pose: CameraPose) {
  return {
    position: [pose.position.x, pose.position.y, pose.position.z] as [number, number, number],
    near: pose.near,
    far: pose.far,
  }
}

// Flips once the lighting provider's asynchronous resources (the lazy sky) attach.
// The wrapper advertises it through SCENE_READY_ATTRIBUTE, which the visual specs await
// before screenshotting. The ready frame is drawn in the renderer's animation loop, and
// React commits the attribute in the commit after it (see useHarnessReadiness), so an
// observable "true" implies the frame exists.
function useHarnessLightingReadiness() {
  const [lightingReady, setLightingReady] = useState(false)
  const handleLightingReady = useCallback(() => setLightingReady(true), [])
  return { lightingReady, handleLightingReady }
}

// Flips once the ambient-occlusion pipeline build settles (install, stale-discard, or
// failure all count, mirroring the sky slice's settled-not-succeeded contract) so a failed
// build cannot hang the capture. Only meaningful when the pass is active for the state.
function useHarnessAmbientOcclusionReadiness() {
  const [ambientOcclusionSettled, setAmbientOcclusionSettled] = useState(false)
  const handleAmbientOcclusionSettled = useCallback(() => setAmbientOcclusionSettled(true), [])
  return { ambientOcclusionSettled, handleAmbientOcclusionSettled }
}

// Combines the four asynchronous readiness signals (lighting, ambient occlusion, and the
// ground and surface textures not loading) into the single gate the captured frame and
// SCENE_READY_ATTRIBUTE share. When the ambient-occlusion pass is active the frame
// waits for both the lazy sky and the pipeline build; when it is inactive the gate is lighting
// readiness alone, so schematic states keep their existing single-signal
// contract unchanged. The wrapper reads ready only from drawnReadyFrame, which the draw
// sets from inside the animation loop once a frame requested with that gate open has drawn.
function useHarnessReadiness(
  ambientOcclusionActive: boolean,
  textures: HarnessTextureStatuses,
  reportReadyFrame: ReadyFrameReport,
): HarnessReadiness {
  const { lightingReady, handleLightingReady } = useHarnessLightingReadiness()
  const { ambientOcclusionSettled, handleAmbientOcclusionSettled } =
    useHarnessAmbientOcclusionReadiness()
  const [drawnReadyFrame, setDrawnReadyFrame] = useState<HarnessReadyFrame | null>(null)
  const handleReadyFrameDrawn = useCallback(
    (frame: HarnessReadyFrame, renderer: MemoryInfoRenderer) => {
      if (reportReadyFrame(renderer)) setDrawnReadyFrame(frame)
    },
    [reportReadyFrame],
  )
  const harnessReady =
    textures.ground !== 'loading' &&
    textures.surface !== 'loading' &&
    lightingReady &&
    (!ambientOcclusionActive || ambientOcclusionSettled)
  return {
    harnessReady,
    drawnReadyFrame,
    handleLightingReady,
    handleAmbientOcclusionSettled,
    handleReadyFrameDrawn,
  }
}

// Updates the scene view with the selected fixture, memoized on the scene key, paint, edge
// overlay, surface images, and ground grass, and frames it from the view's extent. It also loads
// the ground grass and the textures of the paint's tiled-image finishes, and returns the ground
// status applied to the drawn root and the surface texture status as textures.
function useFramedHarnessScene(
  scene: HarnessScene,
  paint: Record<string, SurfaceTreatment>,
  environment: HarnessEnvironment | undefined,
) {
  const edgeOverlay = edgeOverlayDrawn(viewStyleFor(environment?.realistic), false)
  const { images, status: surfaceTextures } = useSurfaceTextures(
    paintAssignments(paint),
    useAssetRegistry(),
  )
  const view = useOwnedSceneView()
  const texture = useGroundGrass()
  const fixture = HARNESS_FIXTURES[scene]
  const ground = texture.appearance
  const framed = useMemo(() => {
    view.update({ graph: fixture, paint, images, ground, edgeOverlay, showRoof: true })
    return { root: view.root, ...view.extent, front: frontDirection(fixture) }
  }, [view, fixture, paint, images, ground, edgeOverlay])
  const groundTexture = useHarnessGround(framed.root, fixture.gradeElevation, texture)
  return { ...framed, view, textures: { ground: groundTexture, surface: surfaceTextures } }
}

// A ready frame was drawn: the view frees what it replaced, and the revisit run moves on.
function useReadyFrameReport(view: SceneView, advance: ReadyFrameReport): ReadyFrameReport {
  return useCallback(
    (renderer: MemoryInfoRenderer) => {
      view.frameDrawn()
      return advance(renderer)
    },
    [view, advance],
  )
}

// The stage owns the readiness flags, so the view gives it a key made from the whole harness
// state: another state mounts a new stage and the flags start again.
export function SceneHarnessView(props: SceneHarnessViewProps = {}) {
  return <HarnessStage key={harnessStateKey(props)} {...props} />
}

// The fixture the stage draws now, framed through the scene view, with the revisit run's memory
// attributes and the report of a drawn ready frame.
function useHarnessStageScene(props: SceneHarnessViewProps) {
  const { paint = NO_PAINT, scene = 'shell', environment, revisit } = props
  const { shownScene, memoryProps, advance } = useHarnessRevisitRun(scene, revisit)
  const framed = useFramedHarnessScene(shownScene, paint, environment)
  const reportReadyFrame = useReadyFrameReport(framed.view, advance)
  const ghost = useHarnessPlacementGhost(shownScene, props.ghostColor)
  return { ...framed, shownScene, memoryProps, reportReadyFrame, ghost }
}

// The quality settings of the harness's level, and whether this state's static frame draws through
// the ambient-occlusion pass at them: the live view's gate, with an absent realistic flag taken as
// schematic.
function resolveHarnessQuality({ quality = 'full', environment }: SceneHarnessViewProps) {
  const qualitySettings = qualitySettingsFor(quality)
  return {
    qualitySettings,
    ambientOcclusionActive: ambientOcclusionActiveFor(
      environment?.realistic ?? false,
      qualitySettings,
    ),
  }
}

function HarnessStage(props: SceneHarnessViewProps) {
  const { root, pose, bounds, front, textures, shownScene, memoryProps, reportReadyFrame, ghost } =
    useHarnessStageScene(props)
  const cameraOverride = resolveHarnessCameraPose(shownScene, props.environment)
  const { qualitySettings, ambientOcclusionActive } = resolveHarnessQuality(props)
  const readiness = useHarnessReadiness(ambientOcclusionActive, textures, reportReadyFrame)
  // React Three Fiber overwrites gl.shadowMap.enabled with !!shadows, so the Canvas
  // `shadows` prop keeps create-renderer's shadowMap setup (and its PCFSoftShadowMap type) alive.
  // forceWebGL pins the WebGL 2 backend so the committed baseline is a hardware-WebGL render
  // that never collides with a future WebGPU baseline.
  return (
    <div
      data-testid="scene-harness"
      {...harnessReadyProps(readiness.drawnReadyFrame, textures.ground)}
      {...memoryProps}
      data-surface-textures={textures.surface}
      style={{ width: HARNESS_WIDTH, height: HARNESS_HEIGHT }}
    >
      <SceneRendererCanvas
        frameloop="never"
        camera={harnessCameraProps(cameraOverride ?? pose)}
        forceWebGL
        shadows
      >
        <color attach="background" args={[HARNESS_BACKGROUND]} />
        {/* Keyed on the root, because React Three Fiber re-attaches a primitive only when it
            remounts; an update that returns a new root then replaces the drawn one. */}
        <primitive key={root.uuid} object={root} />
        <HarnessLighting
          bounds={bounds}
          front={front}
          environment={props.environment}
          backdrop={props.backdrop}
          qualitySettings={qualitySettings}
          onReady={readiness.handleLightingReady}
        />
        <StaticFrame
          framing={{ bounds, cameraOverride, ambientOcclusionActive, ghost }}
          readiness={readiness}
        />
      </SceneRendererCanvas>
    </div>
  )
}
