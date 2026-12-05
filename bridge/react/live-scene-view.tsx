import { useEffect } from 'react'
import { type Site } from '../../core'
import { type EntityScreenPosition } from '../../engine'
import { AmbientOcclusionRenderTakeover } from './ambient-occlusion-render-takeover'
import { effectiveLightingMode } from './effective-lighting-mode'
import type { FramedScene } from './framed-scene'
import { FurnitureModelSignals } from './furniture-model-signals'
import { LiveSceneFrameSignal, useDrawnRevision } from './live-scene-frame-signal'
import { LiveSceneRoot } from './live-scene-root'
import { NearWallFade, nearWallFadeMode } from './near-wall-fade'
import { OrbitCameraControls } from './orbit-camera-controls'
import { usePerceivedColorStore } from './perceived-color-context'
import { PerceivedColorSampler } from './perceived-color-sampler'
import { RendererMemoryProbe } from './renderer-memory-probe'
import { FrameCamera, PresetCamera, type DoorwayStand } from './scene-camera-effects'
import { initialCamera, orbitPivot } from './scene-camera-seed'
import { SceneChrome } from './scene-chrome'
import { SceneRendererCanvas } from './scene-renderer-canvas'
import { SceneLighting } from './scene-lighting'
import { ScenePaneShell } from './scene-pane-shell'
import { SceneProxyOverlay } from './scene-proxy-overlay'
import { SceneProxyProjector } from './scene-proxies'
import { SceneReadinessBoundary } from './scene-readiness-boundary'
import { useSceneRevision } from './scene-revision'
import { SceneSelection } from './scene-selection'
import { selectionAllowed } from './scene-selection-gate'
import { SceneViewToolbar } from './scene-view-toolbar'
import type { TextureStatus } from './texture-cache'
import { useDoorwayTarget } from './use-doorway-target'
import { useEntrySide } from './use-entry-side'
import { useFramedScene } from './use-framed-scene'
import { useLiveViewReadiness, type LiveViewReadinessNotes } from './use-live-view-readiness'
import { useFrontDirection } from './use-front-direction'
import { useProjectSite } from './use-project-site'
import { useSceneProxies } from './use-scene-proxies'
import { useSceneEnvironment, type SceneEnvironmentState } from './use-scene-environment'
import { useSceneNavigation, type SceneNavigationState } from './use-scene-navigation'
import { WalkCameraControls } from './walk-camera-controls'

interface SceneCameraRigProps {
  nav: SceneNavigationState
  framed: FramedScene
  doorway: DoorwayStand | null
}

// The camera behaviors of the live canvas, grouped because they all steer the one
// default camera: the automatic model framing, the preset applier, and the orbit and
// walk controls. The framing and the presets frame from the project front and the entry
// side. The navigation state decides which control is active and whether the user has
// taken over from the automatic framing.
function SceneCameraRig({ nav, framed, doorway }: SceneCameraRigProps) {
  const { root, pose } = framed
  const entry = { front: useFrontDirection(), side: useEntrySide() }
  return (
    <>
      <FrameCamera boxes={framed} active={!nav.userControlled} {...entry} />
      <PresetCamera
        request={nav.presetRequest}
        boxes={framed}
        doorway={doorway}
        {...entry}
        onApplied={nav.notePresetApplied}
      />
      {/* The pivot follows the framing until the user steers; after that only an applied
          preset moves it, so a rebuild of the scene leaves a panned pivot alone. */}
      <OrbitCameraControls
        enabled={nav.mode === 'orbit'}
        initialTarget={nav.savedCamera?.orbitTarget ?? pose.target}
        target={orbitPivot({
          userControlled: nav.userControlled,
          presetPose: nav.presetPose,
          framedPose: pose,
        })}
        onUserControl={nav.markUserControlled}
        onLeave={nav.noteCameraLeft}
      />
      <WalkCameraControls
        enabled={nav.mode === 'walk'}
        onUserControl={nav.markUserControlled}
        root={root}
        savedWalkPose={nav.walkPose}
        onWalkPose={nav.noteWalkPose}
        storedOpenDoorIds={nav.openDoorIds}
        onOpenDoors={nav.noteOpenDoors}
        aimGuide={nav.aimGuide}
      />
    </>
  )
}

interface ViewSceneLightingProps {
  viewEnvironment: SceneEnvironmentState
  site: Site | undefined
  bounds: FramedScene['bounds']
}

// Binds the scene lighting rig to the two view inputs: the view-local color temperature
// and the shared environment session. Realistic mode follows the session mode, and the
// observation instant, cloud cover, and color check flow straight through.
function ViewSceneLighting({ viewEnvironment, site, bounds }: ViewSceneLightingProps) {
  const { colorTemperatureK, environment } = viewEnvironment
  const front = useFrontDirection()
  return (
    <SceneLighting
      colorTemperatureK={colorTemperatureK}
      bounds={bounds}
      realistic={environment.mode === 'realistic'}
      site={site}
      front={front}
      observedAt={environment.observedAt}
      cloudCover={environment.cloudCover}
      colorCheck={environment.colorCheck}
    />
  )
}

interface LiveSceneCanvasProps {
  framed: FramedScene
  nav: SceneNavigationState
  viewEnvironment: SceneEnvironmentState
  site: Site | undefined
  onProxyPositions: (positions: EntityScreenPosition[]) => void
  doorway: DoorwayStand | null
  onSceneAttached: (scene: FramedScene) => () => void
  groundTexture: TextureStatus
}

// The scene-graph elements that render inside the Canvas: the scene root, the
// lighting, the selection and proxy wiring, the camera rig, and the ambient-occlusion
// takeover. Grouped apart from LiveSceneCanvas so that function keeps to the Canvas's
// own setup and its two render-order-sensitive post-processing hooks, the same way
// SceneCameraRig and ViewSceneLighting group their own slice of the scene.
function LiveSceneContents(props: LiveSceneCanvasProps & { readiness: LiveViewReadinessNotes }) {
  const { framed, nav, viewEnvironment, site, onProxyPositions, doorway, readiness } = props
  const { root, bounds, nearWallTargets, roomPolygons, buildingTopWorld } = framed
  return (
    <>
      <LiveSceneRoot framed={framed} onAttached={props.onSceneAttached} />
      <ViewSceneLighting viewEnvironment={viewEnvironment} site={site} bounds={bounds} />
      <SceneSelection
        root={root}
        enabled={selectionAllowed({ enabled: nav.selectionEnabled, mode: nav.mode })}
      />
      <SceneProxyProjector root={root} onPositions={onProxyPositions} />
      <NearWallFade
        targets={nearWallTargets}
        mode={nearWallFadeMode(nav.mode, nav.revealInterior)}
        framingBounds={framed.framingBounds}
        roomPolygons={roomPolygons}
        buildingTopWorld={buildingTopWorld}
      />
      <SceneCameraRig nav={nav} framed={framed} doorway={doorway} />
      <AmbientOcclusionRenderTakeover
        realistic={viewEnvironment.environment.mode === 'realistic'}
        onPipelineBuildStarted={readiness.notePipelineBuildStarted}
        onPipelineSettled={readiness.notePipelineSettled}
      />
    </>
  )
}

// The interactive React Three Fiber canvas: the renderer setup (WebGPU or its WebGL 2
// fallback), the readiness
// boundary around it, and the two post-processing hooks that must stay directly under
// this function (they need the perceived-color store and drawn-frame callback that
// live here). Extracted from LiveSceneView so each function stays within the length
// limit. frameloop="always" renders every frame so interactive camera moves and
// color-temperature changes show continuously, not only when React remounts the scene.
// Props arrive unflattened (the navigation state travels whole, as it does into
// SceneViewToolbar) and pass straight through to LiveSceneContents.
function LiveSceneCanvas(props: LiveSceneCanvasProps) {
  const perceivedColor = usePerceivedColorStore()
  const sceneRevision = useSceneRevision(props.framed)
  const { drawnRevision, noteDrawnRevision } = useDrawnRevision()
  const readiness = useLiveViewReadiness(props.groundTexture)
  // The stored session reaches the live view as the Canvas below is constructed: initialCamera
  // seeds the camera with the position the departing viewer left behind (ADR-0170), and every
  // other stored field arrives as a prop of this render. The Canvas is built from both once the
  // renderer module loads, and no frame can count as drawn before that, so readiness never
  // reports a frame drawn without the session.
  useEffect(() => readiness.noteSessionApplied(), [readiness])
  return (
    <SceneReadinessBoundary sceneRevision={sceneRevision} drawnRevision={drawnRevision}>
      {/* React Three Fiber overwrites gl.shadowMap.enabled with !!shadows while
          configuring the Canvas, so create-renderer's shadowMap setup goes dead
          without this prop. The bare boolean also selects PCFSoftShadowMap,
          matching create-renderer's intent. */}
      <SceneRendererCanvas
        frameloop="always"
        shadows
        camera={initialCamera(props.framed.pose, props.nav.savedCamera?.position ?? null)}
      >
        <LiveSceneContents {...props} readiness={readiness} />
        {/* The sampler must live inside the Canvas because it reads the drawing
            buffer from within the per-frame callback, and it runs at a later
            frame priority than the ambient-occlusion takeover in LiveSceneContents
            so it reads a frame that has already been drawn and composited. */}
        <PerceivedColorSampler store={perceivedColor} />
        <LiveSceneFrameSignal
          revision={sceneRevision}
          onDrawnRevision={noteDrawnRevision}
          onDrawnFrame={readiness.noteFrameDrawn}
        />
        <RendererMemoryProbe />
      </SceneRendererCanvas>
    </SceneReadinessBoundary>
  )
}

// Mounts the React Three Fiber canvas with the engine renderer (WebGPU, or its WebGL 2
// fallback), with a navigation toolbar above it and the accessibility proxy overlay
// beside it. It is rendered only when a backend is available (WebGPU or WebGL 2), so it
// never executes under jsdom; the renderer is constructed in the engine
// layer. The framed-scene wiring lives in useFramedScene, which subscribes to the live
// scene graph scoped to the active floor, so the pane rebuilds and reframes as the plan
// is edited.
export function LiveSceneView() {
  const framedScene = useFramedScene()
  const { graph, buildingView, edgeOverlay, toggleEdgeOverlay, framed, modelsVersion } = framedScene
  const nav = useSceneNavigation()
  const viewEnvironment = useSceneEnvironment()
  const site = useProjectSite()
  const { proxies, selectedIds, onSelect, setPositions } = useSceneProxies(graph)
  const doorway = useDoorwayTarget(graph, selectedIds)
  // The toolbar reads the lighting mode resolved from the user's realistic-lighting choice.
  const lightingMode = effectiveLightingMode(viewEnvironment.environment.mode === 'realistic')

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <SceneChrome>
        <SceneViewToolbar
          nav={nav}
          buildingView={buildingView}
          edgeOverlay={edgeOverlay}
          onToggleEdgeOverlay={toggleEdgeOverlay}
          viewEnvironment={viewEnvironment}
          doorway={doorway}
          lightingMode={lightingMode}
        />
      </SceneChrome>
      <ScenePaneShell mode={nav.mode} aimGuide={nav.aimGuide}>
        <LiveSceneCanvas
          framed={framed}
          nav={nav}
          viewEnvironment={viewEnvironment}
          site={site}
          onProxyPositions={setPositions}
          doorway={doorway}
          onSceneAttached={framedScene.onSceneAttached}
          groundTexture={framedScene.groundTexture}
        />
        <SceneProxyOverlay proxies={proxies} selectedIds={selectedIds} onSelect={onSelect} />
      </ScenePaneShell>
      <FurnitureModelSignals root={framed.root} version={modelsVersion} />
    </div>
  )
}
