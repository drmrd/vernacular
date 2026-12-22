// Component stand-ins keep the PascalCase names of the exports they replace.
/* eslint-disable @typescript-eslint/naming-convention */
import { cleanup, render } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createSettingsService } from '../../session'
import { createScenePlacementStore } from '../scene-placement/scene-placement-store'
import { aPlacement } from '../scene-placement/scene-placement-test-support'
import { LiveSceneView } from './live-scene-view'
import { ScenePlacementProvider } from './scene-placement-context'
import { SettingsProvider } from './settings-context'

// Everything around the canvas is an inert stand-in, so the test sees only the props that the
// placement and the selection get from the live view.
const seen = vi.hoisted(() => ({
  canvasProps: undefined as Record<string, unknown> | undefined,
  takeoverProps: undefined as Record<string, unknown> | undefined,
  lightingProps: undefined as Record<string, unknown> | undefined,
  placementProps: undefined as Record<string, unknown> | undefined,
  selectionProps: undefined as Record<string, unknown> | undefined,
}))
const AIM = vi.hoisted(() => () => undefined)

vi.mock('../../engine', () => ({ detectRenderBackend: () => 'webgl2' }))

vi.mock('./scene-renderer-canvas', () => ({
  SceneRendererCanvas: (props: Record<string, unknown> & { children?: ReactNode }) => {
    const { children, ...rest } = props
    seen.canvasProps = rest
    return children
  },
}))
vi.mock('./ambient-occlusion-render-takeover', () => ({
  AmbientOcclusionRenderTakeover: (props: Record<string, unknown>) => {
    seen.takeoverProps = props
    return null
  },
}))

const FRAMED = vi.hoisted(() => ({
  pose: {},
  bounds: {},
  root: {},
  nearWallTargets: [],
  roomPolygons: [],
  buildingTopWorld: 0,
  framingBounds: {},
}))
const NAV = vi.hoisted(() => ({
  mode: 'orbit',
  savedCamera: null,
  aimGuide: false,
  selectionEnabled: false,
}))
const HOLD = vi.hoisted(() => ({ framesHeld: false, sceneHeld: false, onLightingReady: () => {} }))
const READINESS = vi.hoisted(() => ({
  noteSessionApplied: () => () => {},
  noteFrameDrawn: () => {},
  notePipelineBuildStarted: () => {},
  notePipelineSettled: () => {},
}))

vi.mock('./use-framed-scene', () => ({
  useFramedScene: () => ({
    graph: {},
    buildingView: {},
    edgeOverlay: false,
    toggleEdgeOverlay: () => {},
    framed: FRAMED,
    modelsVersion: 0,
    sceneVersion: 0,
    surfaceTextures: 'off',
    onSceneAttached: () => () => {},
    pick: () => undefined,
    aim: AIM,
    groundTexture: 'ready',
  }),
}))
vi.mock('./use-scene-navigation', () => ({ useSceneNavigation: () => NAV }))
vi.mock('./use-scene-environment', () => ({
  useSceneEnvironment: () => ({ environment: { style: 'daylight' } }),
}))
vi.mock('./use-project-site', () => ({ useProjectSite: () => undefined }))
vi.mock('./use-scene-proxies', () => ({
  useSceneProxies: () => ({
    proxies: [],
    selectedIds: [],
    onSelect: () => {},
    setPositions: () => {},
  }),
}))
vi.mock('./use-doorway-target', () => ({ useDoorwayTarget: () => null }))
vi.mock('./use-front-direction', () => ({ useFrontDirection: () => 0 }))
vi.mock('./use-lighting-hold', () => ({ useLightingHold: () => HOLD }))
vi.mock('./use-live-view-readiness', () => ({ useLiveViewReadiness: () => READINESS }))
vi.mock('./scene-revision', () => ({ useSceneRevision: () => 0 }))
vi.mock('./scene-camera-seed', () => ({ initialCamera: () => ({}) }))
vi.mock('./live-scene-frame-signal', () => ({
  useDrawnRevision: () => ({
    drawnRevision: 0,
    firstFrameDrawn: true,
    noteDrawnRevision: () => {},
  }),
  LiveSceneFrameSignal: () => null,
}))
vi.mock('./scene-readiness-boundary', () => ({
  SceneReadinessBoundary: ({ children }: { children: ReactNode }) => children,
}))
vi.mock('./scene-pane-shell', () => ({
  ScenePaneShell: ({ children }: { children: ReactNode }) => children,
}))

const inert = vi.hoisted(() => () => null)
vi.mock('./scene-chrome', () => ({
  SceneChrome: inert,
  SceneChromeProvider: ({ children }: { children: ReactNode }) => children,
}))
vi.mock('./scene-view-toolbar', () => ({ SceneViewToolbar: inert }))
vi.mock('./scene-proxy-overlay', () => ({ SceneProxyOverlay: inert }))
vi.mock('./furniture-model-signals', () => ({ FurnitureModelSignals: inert }))
vi.mock('./live-scene-root', () => ({ LiveSceneRoot: inert }))
vi.mock('./scene-lighting', () => ({
  SceneLighting: (props: Record<string, unknown>) => {
    seen.lightingProps = props
    return null
  },
}))
vi.mock('./scene-selection', () => ({
  SceneSelection: (props: Record<string, unknown>) => {
    seen.selectionProps = props
    return null
  },
}))
vi.mock('./scene-placement', () => ({
  ScenePlacement: (props: Record<string, unknown>) => {
    seen.placementProps = props
    return null
  },
}))
vi.mock('./scene-proxies', () => ({ SceneProxyProjector: inert }))
vi.mock('./near-wall-fade', () => ({ NearWallFade: inert, nearWallFadeMode: () => 'off' }))
vi.mock('./scene-camera-rig', () => ({ SceneCameraRig: inert }))
vi.mock('./perceived-color-sampler', () => ({ PerceivedColorSampler: inert }))
vi.mock('./renderer-memory-probe', () => ({ RendererMemoryProbe: inert }))

beforeEach(() => {
  seen.placementProps = undefined
  seen.selectionProps = undefined
  NAV.mode = 'orbit'
  NAV.selectionEnabled = false
})
afterEach(cleanup)

function renderLiveView(heldPlacement = false): void {
  const service = createSettingsService()
  const store = createScenePlacementStore()
  if (heldPlacement) store.set(aPlacement())
  const view = createElement(SettingsProvider, {
    service,
    children: createElement(LiveSceneView, {}),
  })
  render(createElement(ScenePlacementProvider, { store, children: view }))
}

function selectionGivenByTheView(heldPlacement: boolean): unknown {
  renderLiveView(heldPlacement)
  const { enabled, root } = seen.selectionProps ?? {}
  cleanup()
  return { enabled, root }
}

describe('LiveSceneView placement', () => {
  it.each(['orbit', 'walk'] as const)(
    'hands the placement the aim of the framed scene and the %s mode',
    (mode) => {
      NAV.mode = mode

      renderLiveView()

      expect(seen.placementProps).toEqual({ aim: AIM, mode })
    },
  )

  it('keeps selection on the click in orbit mode and off in walk mode, as with no placement', () => {
    NAV.selectionEnabled = true
    renderLiveView()
    expect(seen.selectionProps?.['enabled']).toBe(true)
    cleanup()

    NAV.mode = 'walk'
    renderLiveView()
    expect(seen.selectionProps?.['enabled']).toBe(false)
  })

  it('leaves selection on the click in orbit mode while a placement is held, as with none', () => {
    NAV.selectionEnabled = true

    const withPlacement = selectionGivenByTheView(true)
    const withNone = selectionGivenByTheView(false)

    expect(withPlacement).toEqual(withNone)
    expect(withPlacement).toMatchObject({ enabled: true })
  })
})
