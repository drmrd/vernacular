// Component stand-ins keep the PascalCase names of the exports they replace.
/* eslint-disable @typescript-eslint/naming-convention */
import { cleanup, render } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createSettingsService } from '../../session'
import { LiveSceneView } from './live-scene-view'
import { SceneCanvas } from './scene-canvas'
import { SettingsProvider } from './settings-context'

// The live view hands its frame loop mode to the renderer canvas. Everything around the canvas is
// an inert stand-in, so the test sees only the props that the canvas gets.
const seen = vi.hoisted(() => ({
  canvasProps: undefined as Record<string, unknown> | undefined,
}))

vi.mock('../../engine', () => ({ detectRenderBackend: () => 'webgl2' }))

vi.mock('./scene-renderer-canvas', () => ({
  SceneRendererCanvas: (props: Record<string, unknown> & { children?: ReactNode }) => {
    const { children, ...rest } = props
    seen.canvasProps = rest
    return children
  },
}))
vi.mock('./ambient-occlusion-render-takeover', () => ({
  AmbientOcclusionRenderTakeover: () => null,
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
const NAV = vi.hoisted(() => ({ mode: 'orbit', savedCamera: null, aimGuide: false }))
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
    surfaceTextures: 'off',
    onSceneAttached: () => () => {},
    pick: () => undefined,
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
vi.mock('./scene-lighting', () => ({ SceneLighting: inert }))
vi.mock('./scene-selection', () => ({ SceneSelection: inert }))
vi.mock('./scene-proxies', () => ({ SceneProxyProjector: inert }))
vi.mock('./near-wall-fade', () => ({ NearWallFade: inert, nearWallFadeMode: () => 'off' }))
vi.mock('./scene-camera-rig', () => ({ SceneCameraRig: inert }))
vi.mock('./perceived-color-sampler', () => ({ PerceivedColorSampler: inert }))
vi.mock('./renderer-memory-probe', () => ({ RendererMemoryProbe: inert }))

beforeEach(() => {
  seen.canvasProps = undefined
})
afterEach(cleanup)

// The frame loop prop is new on both components, so the props travel as a plain object that
// the weak prop types of the two components accept.
const ALWAYS_FRAMELOOP = { frameloop: 'always' } as object

function renderInSettings(view: ReactNode): void {
  const service = createSettingsService()
  render(createElement(SettingsProvider, { service, children: view }))
}

describe('LiveSceneView frame loop', () => {
  it('draws on demand by default, so an idle view runs no frames', () => {
    renderInSettings(createElement(LiveSceneView, {}))
    expect(seen.canvasProps?.['frameloop']).toBe('demand')
  })

  it('draws every frame when the caller asks for the always mode', () => {
    renderInSettings(createElement(LiveSceneView, ALWAYS_FRAMELOOP))
    expect(seen.canvasProps?.['frameloop']).toBe('always')
  })

  it('forwards the always mode asked of the 3D viewport to the renderer canvas', () => {
    renderInSettings(createElement(SceneCanvas, ALWAYS_FRAMELOOP))
    expect(seen.canvasProps?.['frameloop']).toBe('always')
  })
})
