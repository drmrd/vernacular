// Component stand-ins keep the PascalCase names of the exports they replace.
/* eslint-disable @typescript-eslint/naming-convention */
import { cleanup, render } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { qualitySettingsFor } from '../../core'
import { createSettingsService } from '../../session'
import { LiveSceneView } from './live-scene-view'
import { QUALITY_SETTING } from './quality-setting'
import { SceneCanvas } from './scene-canvas'
import { SettingsProvider } from './settings-context'

// The live view hands the quality level to the renderer. Everything around the canvas is an
// inert stand-in, so the test sees only the props that the canvas and the occlusion takeover get.
const seen = vi.hoisted(() => ({
  canvasProps: undefined as Record<string, unknown> | undefined,
  takeoverProps: undefined as Record<string, unknown> | undefined,
  lightingProps: undefined as Record<string, unknown> | undefined,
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
    sceneVersion: 0,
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
vi.mock('./scene-lighting', () => ({
  SceneLighting: (props: Record<string, unknown>) => {
    seen.lightingProps = props
    return null
  },
}))
vi.mock('./scene-selection', () => ({ SceneSelection: inert }))
vi.mock('./scene-placement', () => ({ ScenePlacement: inert }))
vi.mock('./scene-proxies', () => ({ SceneProxyProjector: inert }))
vi.mock('./near-wall-fade', () => ({ NearWallFade: inert, nearWallFadeMode: () => 'off' }))
vi.mock('./scene-camera-rig', () => ({ SceneCameraRig: inert }))
vi.mock('./perceived-color-sampler', () => ({ PerceivedColorSampler: inert }))
vi.mock('./renderer-memory-probe', () => ({ RendererMemoryProbe: inert }))

beforeEach(() => {
  seen.canvasProps = undefined
  seen.takeoverProps = undefined
  seen.lightingProps = undefined
})
afterEach(cleanup)

function renderLiveViewAt(pin: 'full' | 'plain'): void {
  const service = createSettingsService()
  service.set(QUALITY_SETTING, pin)
  render(createElement(SettingsProvider, { service, children: createElement(LiveSceneView, {}) }))
}

describe('LiveSceneView props', () => {
  it('caps the canvas pixel ratio at the plain level', () => {
    renderLiveViewAt('plain')
    expect(seen.canvasProps?.['dpr']).toEqual([1, qualitySettingsFor('plain').maxPixelRatio])
  })

  it('leaves the canvas pixel ratio uncapped at the full level', () => {
    renderLiveViewAt('full')
    expect(seen.canvasProps).toBeDefined()
    expect(seen.canvasProps).not.toHaveProperty('dpr')
  })

  it('hands the occlusion takeover the settings of the stored level', () => {
    renderLiveViewAt('plain')
    expect(seen.takeoverProps?.['qualitySettings']).toEqual(qualitySettingsFor('plain'))
  })

  it('hands the occlusion takeover the full settings when full is stored on WebGL 2', () => {
    renderLiveViewAt('full')
    expect(seen.takeoverProps?.['qualitySettings']).toEqual(qualitySettingsFor('full'))
  })

  it('hands the lighting the settings of the stored level', () => {
    renderLiveViewAt('plain')
    expect(seen.lightingProps?.['qualitySettings']).toEqual(qualitySettingsFor('plain'))
  })

  it('hands the lighting the full settings when full is stored on WebGL 2', () => {
    renderLiveViewAt('full')
    expect(seen.lightingProps?.['qualitySettings']).toEqual(qualitySettingsFor('full'))
  })
})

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
    renderInSettings(createElement(LiveSceneView, { frameloop: 'always' }))
    expect(seen.canvasProps?.['frameloop']).toBe('always')
  })

  it('forwards the always mode asked of the 3D viewport to the renderer canvas', () => {
    renderInSettings(createElement(SceneCanvas, { frameloop: 'always' }))
    expect(seen.canvasProps?.['frameloop']).toBe('always')
  })
})
