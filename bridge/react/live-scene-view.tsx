import { useEffect } from 'react'
import { BUILTIN_ELEMENT_KINDS, type QualitySettings, type Site } from '../../core'
import { type EntityScreenPosition, type SceneView } from '../../engine'
import { AmbientOcclusionRenderTakeover } from './ambient-occlusion-render-takeover'
import type { FramedScene } from '../../engine'
import { FurnitureModelSignals } from './furniture-model-signals'
import { LiveSceneFrameSignal, useDrawnRevision } from './live-scene-frame-signal'
import { LiveSceneRoot } from './live-scene-root'
import { NearWallFade, nearWallFadeMode } from './near-wall-fade'
import { usePerceivedColorStore } from './perceived-color-context'
import { PerceivedColorSampler } from './perceived-color-sampler'
import { RendererMemoryProbe } from './renderer-memory-probe'
import { type DoorwayStand } from './scene-camera-effects'
import { SceneCameraRig } from './scene-camera-rig'
import { initialCamera } from './scene-camera-seed'
import { SceneChrome } from './scene-chrome'
import { SceneRendererCanvas } from './scene-renderer-canvas'
import { ViewSceneLighting } from './view-scene-lighting'
import { canvasPixelRatioFor, useQualitySettings } from './use-quality-settings'
import { useLightingHold, type LightingHold } from './use-lighting-hold'
import { ScenePaneShell } from './scene-pane-shell'
import { SceneProxyOverlay } from './scene-proxy-overlay'
import { SceneProxyProjector } from './scene-proxies'
import { SceneReadinessBoundary } from './scene-readiness-boundary'
import { useSceneRevision } from './scene-revision'
import { ScenePlacement } from './scene-placement'
import { SceneSelection } from './scene-selection'
import { selectionAllowed } from './scene-selection-gate'
import { SceneViewToolbar } from './scene-view-toolbar'
import type { TextureStatus } from './texture-cache'
import { useDoorwayTarget } from './use-doorway-target'
import { useFramedScene } from './use-framed-scene'
import { useLiveViewReadiness, type LiveViewReadinessNotes } from './use-live-view-readiness'
import { useProjectSite } from './use-project-site'
import { useSceneProxies } from './use-scene-proxies'
import { useSceneEnvironment, type SceneEnvironmentState } from './use-scene-environment'
import { useSceneNavigation, type SceneNavigationState } from './use-scene-navigation'

/** How often the live canvas draws: on demand, or on every animation frame. */
export type SceneFrameloop = 'always' | 'demand'

interface LiveSceneCanvasProps {
  frameloop: SceneFrameloop
  framed: FramedScene
  sceneVersion: number
  nav: SceneNavigationState
  viewEnvironment: SceneEnvironmentState
  site: Site | undefined
  onProxyPositions: (positions: EntityScreenPosition[]) => void
  doorway: DoorwayStand | null
  onSceneAttached: (scene: FramedScene) => () => void
  /** The view's pick and aim, which work in its latest root. */
  pointer: Pick<SceneView, 'pick' | 'aim'>
  groundTexture: TextureStatus
  backdrop: string | undefined
}

type LiveSceneContentsProps = LiveSceneCanvasProps & {
  readiness: LiveViewReadinessNotes
  hold: LightingHold
  qualitySettings: QualitySettings
}

type HeldSceneLightingProps = Pick<
  LiveSceneContentsProps,
  'viewEnvironment' | 'site' | 'hold' | 'framed' | 'backdrop' | 'qualitySettings'
>

// The lighting rig, which waits for the scene while the lighting hold keeps it out.
function HeldSceneLighting({
  viewEnvironment,
  site,
  hold,
  framed,
  backdrop,
  qualitySettings,
}: HeldSceneLightingProps) {
  return (
    <ViewSceneLighting
      viewEnvironment={viewEnvironment}
      site={site}
      bounds={hold.sceneHeld ? null : framed.bounds}
      backdrop={backdrop}
      qualitySettings={qualitySettings}
      onReady={hold.onLightingReady}
    />
  )
}

type SceneAmbientOcclusionProps = Pick<
  LiveSceneContentsProps,
  'viewEnvironment' | 'qualitySettings' | 'readiness'
>

// The ambient-occlusion takeover, which reports its pipeline builds to the readiness notes.
function SceneAmbientOcclusion({
  viewEnvironment,
  qualitySettings,
  readiness,
}: SceneAmbientOcclusionProps) {
  return (
    <AmbientOcclusionRenderTakeover
      realistic={viewEnvironment.environment.style === 'daylight'}
      qualitySettings={qualitySettings}
      onPipelineBuildStarted={readiness.notePipelineBuildStarted}
      onPipelineSettled={readiness.notePipelineSettled}
    />
  )
}

type ScenePointerInputsProps = Pick<
  LiveSceneContentsProps,
  'framed' | 'sceneVersion' | 'pointer' | 'nav'
>

// What a click or a pointer does on the canvas: select, gated by the toggle and the mode, and
// aim and place a held placement, gated inside by the mode and the pointer capture.
function ScenePointerInputs({ framed, sceneVersion, pointer, nav }: ScenePointerInputsProps) {
  return (
    <>
      <SceneSelection
        root={framed.root}
        sceneVersion={sceneVersion}
        pick={pointer.pick}
        enabled={selectionAllowed({ enabled: nav.selectionEnabled, mode: nav.mode })}
      />
      <ScenePlacement aim={pointer.aim} mode={nav.mode} />
    </>
  )
}

// The scene-graph elements that render inside the Canvas: the scene root, the
// lighting, the selection and proxy wiring, the camera rig, and the ambient-occlusion
// takeover. Grouped apart from LiveSceneCanvas so that function keeps to the Canvas's
// own setup and its two render-order-sensitive post-processing hooks, the same way
// SceneCameraRig and ViewSceneLighting group their own slice of the scene.
function LiveSceneContents(props: LiveSceneContentsProps) {
  const { framed, nav, viewEnvironment, onProxyPositions, doorway, readiness, hold } = props
  return (
    <>
      <LiveSceneRoot
        framed={framed}
        onAttached={props.onSceneAttached}
        held={hold.sceneHeld}
        sceneVersion={props.sceneVersion}
      />
      <HeldSceneLighting
        viewEnvironment={viewEnvironment}
        site={props.site}
        hold={hold}
        framed={framed}
        backdrop={props.backdrop}
        qualitySettings={props.qualitySettings}
      />
      <ScenePointerInputs {...props} />
      <SceneProxyProjector root={framed.root} onPositions={onProxyPositions} />
      <NearWallFade
        targets={framed.nearWallTargets}
        mode={nearWallFadeMode(nav.mode, nav.revealInterior)}
        framingBounds={framed.framingBounds}
        roomPolygons={framed.roomPolygons}
        buildingTopWorld={framed.buildingTopWorld}
      />
      <SceneCameraRig nav={nav} framed={framed} doorway={doorway} />
      <SceneAmbientOcclusion
        viewEnvironment={viewEnvironment}
        qualitySettings={props.qualitySettings}
        readiness={readiness}
      />
    </>
  )
}

// The lighting hold and the readiness notes of one live canvas.
function useLiveCanvasSignals(props: LiveSceneCanvasProps) {
  const hold = useLightingHold({
    style: props.viewEnvironment.environment.style,
    backdrop: props.backdrop,
  })
  const readiness = useLiveViewReadiness(props.groundTexture, hold.framesHeld)
  // The stored session reaches the live view while the live canvas that calls this hook builds
  // its Canvas: initialCamera seeds the camera with the position the departing viewer left
  // behind (ADR-0170), and every other stored field arrives as a prop of this render. The Canvas
  // is built from both once the renderer module loads, and no frame can count as drawn before
  // that, so readiness never reports a frame drawn without the session.
  useEffect(() => readiness.noteSessionApplied(), [readiness])
  return { hold, readiness }
}

// The interactive React Three Fiber canvas: the renderer setup (WebGPU or its WebGL 2
// fallback), the readiness
// boundary around it, and the two post-processing hooks that must stay directly under
// this function (they need the perceived-color store and drawn-frame callback that
// live here). Extracted from LiveSceneView so each function stays within the length
// limit. The frame loop is on demand unless the caller asks for "always", so an idle
// view draws nothing.
// Props arrive unflattened (the navigation state travels whole, as it does into
// SceneViewToolbar) and pass straight through to LiveSceneContents.
function LiveSceneCanvas(props: LiveSceneCanvasProps) {
  const perceivedColor = usePerceivedColorStore()
  const qualitySettings = useQualitySettings()
  const pixelRatio = canvasPixelRatioFor(qualitySettings)
  const sceneRevision = useSceneRevision(props.framed)
  const signals = useLiveCanvasSignals(props)
  const { hold, readiness } = signals
  const { drawnRevision, firstFrameDrawn, noteDrawnRevision } = useDrawnRevision(hold.framesHeld)
  return (
    <SceneReadinessBoundary
      sceneRevision={sceneRevision}
      drawnRevision={drawnRevision}
      firstFrameDrawn={firstFrameDrawn}
    >
      {/* React Three Fiber overwrites gl.shadowMap.enabled with !!shadows while
          configuring the Canvas, so create-renderer's shadowMap setup goes dead
          without this prop. The bare boolean also selects PCFSoftShadowMap,
          matching create-renderer's intent. */}
      <SceneRendererCanvas
        frameloop={props.frameloop}
        shadows
        camera={initialCamera(props.framed.pose, props.nav.savedCamera?.position ?? null)}
        {...(pixelRatio === undefined ? {} : { dpr: pixelRatio })}
      >
        <LiveSceneContents {...props} {...signals} qualitySettings={qualitySettings} />
        {/* The sampler must live inside the Canvas because it reads the drawing
            buffer from within the per-frame callback, and it runs at a later
            frame priority than the ambient-occlusion takeover in LiveSceneContents
            so it reads a frame that has already been drawn and composited. */}
        <PerceivedColorSampler store={perceivedColor} />
        <LiveSceneFrameSignal
          revision={sceneRevision}
          onDrawnRevision={noteDrawnRevision}
          onDrawnFrame={readiness.noteFrameDrawn}
          held={hold.framesHeld}
          groundTexture={props.groundTexture}
        />
        <RendererMemoryProbe />
      </SceneRendererCanvas>
    </SceneReadinessBoundary>
  )
}

interface LiveSceneViewProps {
  backdrop?: string | undefined
  frameloop?: SceneFrameloop | undefined
}

const ELEMENT_KINDS = BUILTIN_ELEMENT_KINDS
const VIEW_STYLE = { display: 'flex', flexDirection: 'column', height: '100%' } as const

// Mounts the React Three Fiber canvas with the engine renderer (WebGPU, or its WebGL 2
// fallback), with a navigation toolbar above it and the accessibility proxy overlay
// beside it. It is rendered only when a backend is available (WebGPU or WebGL 2), so it
// never executes under jsdom; the renderer is constructed in the engine
// layer. The framed-scene wiring lives in useFramedScene, which subscribes to the live
// scene graph scoped to the active floor, so the pane rebuilds and reframes as the plan
// is edited.
export function LiveSceneView({ backdrop, frameloop = 'demand' }: LiveSceneViewProps) {
  const framedScene = useFramedScene()
  const { graph, buildingView, edgeOverlay, toggleEdgeOverlay, framed, modelsVersion } = framedScene
  const nav = useSceneNavigation()
  const viewEnvironment = useSceneEnvironment()
  const site = useProjectSite()
  const { proxies, selectedIds, onSelect, setPositions } = useSceneProxies(ELEMENT_KINDS)
  const doorway = useDoorwayTarget(graph, selectedIds)

  return (
    <div style={VIEW_STYLE} data-surface-textures={framedScene.surfaceTextures}>
      <SceneChrome>
        <SceneViewToolbar
          nav={nav}
          buildingView={buildingView}
          edgeOverlay={edgeOverlay}
          onToggleEdgeOverlay={toggleEdgeOverlay}
          doorway={doorway}
        />
      </SceneChrome>
      <ScenePaneShell mode={nav.mode} aimGuide={nav.aimGuide}>
        <LiveSceneCanvas
          frameloop={frameloop}
          framed={framed}
          sceneVersion={framedScene.sceneVersion}
          nav={nav}
          viewEnvironment={viewEnvironment}
          site={site}
          onProxyPositions={setPositions}
          doorway={doorway}
          onSceneAttached={framedScene.onSceneAttached}
          pointer={framedScene}
          groundTexture={framedScene.groundTexture}
          backdrop={backdrop}
        />
        <SceneProxyOverlay proxies={proxies} selectedIds={selectedIds} onSelect={onSelect} />
      </ScenePaneShell>
      <FurnitureModelSignals root={framed.root} version={modelsVersion} />
    </div>
  )
}
