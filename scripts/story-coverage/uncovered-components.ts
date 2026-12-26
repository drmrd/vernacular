/* eslint-disable max-lines --
 * This file is a flat list of data entries that grows by one entry per component
 * that cannot earn an isolated story, so the per-file line cap does not measure
 * anything useful here. */
// The story-coverage ratchet allowlist (ADR-0111).
//
// Every component module under app/, editor/, and bridge/ that does not yet
// have a co-located <basename>.stories.tsx is recorded here with the reason it
// is tolerated as uncovered. The live story-coverage guard reads this list and
// fails three ways: a new uncovered module that is not listed here, a listed
// module that has since gained a story (remove it), and a listed file that no
// longer exists (remove it). As story coverage lands, entries leave this list
// in lockstep. The per-area backfill (issue #275) has reached its floor: every
// entry left here is a component that cannot earn a meaningful isolated story,
// so each one carries the settled reason it stays.
//
// `file` is a repository-relative POSIX path so the data is portable across
// machines and CI; the guard resolves each one to an absolute path at run time.
// `component` is the module's primary exported component name, a human label at
// module granularity. `reason` is a descriptive English sentence (no shorthand
// codes) grouped by area: the app orchestrators, the bridge and scene layer, and
// the remaining editor providers and full-tree surfaces.

export const UNCOVERED_COMPONENTS: {
  component: string
  file: string
  reason: string
}[] = [
  // --- app/ orchestrators -------------------------------------------------
  {
    component: 'AssetProviders',
    file: 'app/asset-providers.tsx',
    reason:
      'top-level asset provider tree that wires the project, library, and asset-cache contexts together; it is composed from the full editor provider stack rather than rendered in isolation, so it is a permanent allowlist candidate (see ADR-0111).',
  },
  {
    component: 'AppSettings',
    file: 'app/app-settings.tsx',
    reason:
      'mount that builds the settings service once, over the given port or over the settings this browser keeps in its local storage, and gives it to the whole application through the settings provider; it renders nothing of its own, so an isolated story would be a wrapper with nothing to show, and the visible effects of the settings (the stored theme, the snap preferences) are shown by the stories and tests of the components that read them, so it is a permanent allowlist candidate (see ADR-0111).',
  },

  // --- bridge / scene (live R3F Canvas or WebGPU context) -----------------
  {
    component: 'ActiveFloorProvider',
    file: 'bridge/react/active-floor-provider.tsx',
    reason:
      'context provider for the active floor that only has meaning inside the editor session and scene tree; an isolated browser-mode story is not feasible, so it is a permanent allowlist candidate (see ADR-0111).',
  },
  {
    component: 'AmbientOcclusionRenderTakeover',
    file: 'bridge/react/ambient-occlusion-render-takeover.tsx',
    reason:
      'registers the live view per-frame render takeover through useFrame and renders no DOM (it returns null); it requires a live R3F Canvas, a Three.js scene and camera, and the WebGPU renderer to build the ambient-occlusion pass, so an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'CameraControlsHint',
    file: 'bridge/react/camera-controls-hint.tsx',
    reason:
      'overlay caption for the scene pane that reads the live scene drag state; it requires the R3F scene context, so an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'EditorSessionProvider',
    file: 'bridge/react/editor-session-provider.tsx',
    reason:
      'root editor-session context provider; it only has meaning wrapping the full editor and scene tree, so an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'EnvironmentSessionProvider',
    file: 'bridge/react/environment-session-provider.tsx',
    reason:
      'environment-session context provider that only has meaning wrapping the tool rail and the scene view; an isolated browser-mode story is not feasible, so it is a permanent allowlist candidate (see ADR-0111).',
  },
  {
    component: 'FurnitureModelSignals',
    file: 'bridge/react/furniture-model-signals.tsx',
    reason:
      'requires a live R3F Canvas to load and report furniture model signals; an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'LiveSceneFrameSignal',
    file: 'bridge/react/live-scene-frame-signal.tsx',
    reason:
      'reports each drawn live-view frame through useFrame to the drawn-frame and readiness readers and renders no DOM (it returns null); it requires a live R3F Canvas and an already drawn frame, so an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'LiveSceneRoot',
    file: 'bridge/react/live-scene-root.tsx',
    reason:
      'the library root of the live scene that reports when a new framed scene is attached so the retired build can be freed; it renders the R3F scene primitive and no DOM, and it only has meaning inside a live R3F Canvas, so an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111 and ADR-0226).',
  },
  {
    component: 'LiveSceneView',
    file: 'bridge/react/live-scene-view.tsx',
    reason:
      'requires a live R3F Canvas and a GPU renderer (WebGPU or its WebGL 2 fallback); an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'NearWallFade',
    file: 'bridge/react/near-wall-fade.tsx',
    reason:
      'reads the live camera each frame through useFrame to fade the prepared exterior walls and renders no DOM (it returns null); it requires a live R3F Canvas and a Three.js camera, so an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'OrbitCameraControls',
    file: 'bridge/react/orbit-camera-controls.tsx',
    reason:
      'requires a live R3F Canvas and a Three.js camera; an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'PerceivedColorProvider',
    file: 'bridge/react/perceived-color-provider.tsx',
    reason:
      'perceived-color context provider that only has meaning wrapping the paint inspector and the scene view; an isolated browser-mode story is not feasible, so it is a permanent allowlist candidate (see ADR-0111).',
  },
  {
    component: 'PerceivedColorReadout',
    file: 'editor/paint/perceived-color-readout.tsx',
    reason:
      'renders the sampled swatch and shift label and could carry a story, but its rendered baseline belongs with the issue #551 family-baseline batch; recording it here keeps the gap tracked instead of hand-rolling an unreviewed story.',
  },
  {
    component: 'PerceivedColorSampler',
    file: 'bridge/react/perceived-color-sampler.tsx',
    reason:
      'reads the drawing buffer inside the per-frame callback to fulfil a pending color sample and renders no DOM (it returns null); it requires a live R3F Canvas and an already drawn frame, so an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'PlainSceneFailureView',
    file: 'bridge/react/plain-scene-failure-view.tsx',
    reason:
      'a switch over the two plain failure views, each of which has a story of its own, so a separate story would repeat them (see ADR-0111).',
  },
  {
    component: 'ReasonDescription',
    file: 'bridge/react/reason-description.tsx',
    reason:
      'renders only a hidden span that an unavailable control points at with aria-describedby, so an isolated story would show nothing; the toolbar button and tool chip stories and tests cover it where it is used (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'RendererMemoryProbe',
    file: 'bridge/react/renderer-memory-probe.tsx',
    reason:
      'test-only probe that writes the live renderer geometry and texture counts onto the canvas through useFrame behind the ?e2e runtime flag and renders no DOM (it returns null); it requires a live R3F Canvas and renderer, so an isolated browser-mode story is not feasible, and the GPU check in e2e/tests/scene-edge-overlay-resources.spec.ts covers it (permanent allowlist candidate, see ADR-0111 and ADR-0226).',
  },
  {
    component: 'FrameCamera / PresetCamera',
    file: 'bridge/react/scene-camera-effects.tsx',
    reason:
      'hosts the R3F camera-effect helpers (frame-on-bounds and preset snapping) that read the live camera through useThree and render no DOM; they require a live R3F Canvas and a Three.js camera, so an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'SceneCameraRig',
    file: 'bridge/react/scene-camera-rig.tsx',
    reason:
      'mounts the R3F camera behaviors for the live view and renders no DOM; it needs a live R3F Canvas and a Three.js camera, so an isolated browser-mode story is not feasible. It was split out of live-scene-view.tsx to keep that module under its size budget and is only rendered inside LiveSceneView, which is itself recorded here (see ADR-0111).',
  },
  {
    component: 'SceneCanvas',
    file: 'bridge/react/scene-canvas.tsx',
    reason:
      'mounts the R3F Canvas and WebGPU renderer directly; an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'SceneDisplayOptions',
    file: 'bridge/react/scene-display-options.tsx',
    reason:
      'the display-options group (the surface-edge overlay toggle) extracted from scene-nav-toolbar.tsx; it is only rendered inside SceneNavToolbar, which has its own story, and its DOM is exercised through the scene-nav-toolbar tests, so a separate isolated story would duplicate that coverage (see ADR-0111).',
  },
  {
    component: 'SceneChrome',
    file: 'bridge/react/scene-chrome.tsx',
    reason:
      'draws nothing of its own: it shows or removes the scene controls it wraps while a failure view is mounted, and the controls have their own coverage (see ADR-0111).',
  },
  {
    component: 'SceneChromeProvider',
    file: 'bridge/react/scene-chrome.tsx',
    reason:
      'context provider that only has meaning around the live scene view and a failure view that stands in for it; an isolated browser-mode story is not feasible (see ADR-0111).',
  },
  {
    component: 'SceneFailureHost',
    file: 'bridge/react/scene-failure-host.tsx',
    reason:
      'draws nothing of its own: it wraps the failure view that fills the slot in the element that marks the failure kind, and the views it wraps have stories (see ADR-0111).',
  },
  {
    component: 'SceneDepthRange',
    file: 'bridge/react/scene-depth-range.tsx',
    reason:
      'keeps the near and far planes of the live camera on the scene bounds through useFrame and renders no DOM (it returns null); it requires a live R3F Canvas and a Three.js camera, so an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'FailureProbe',
    file: 'bridge/react/scene-failure-probe-test-support.tsx',
    reason:
      'test-only probe that fills the failure slot in the scene-canvas and failure-host tests: one button that shows the failure kind it was given and hands a click to the reload callback; it is never rendered by the app, so an isolated story would document nothing a user sees (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'ScopeToggle',
    file: 'bridge/react/scene-nav-segmented-toggles.tsx',
    reason:
      'the view-scope segmented toggle (this floor or the whole building) extracted from scene-nav-toolbar.tsx; it is only rendered inside SceneNavToolbar, which has its own story, and its DOM is exercised through the scene-nav-toolbar tests, so a separate isolated story would duplicate that coverage (see ADR-0111).',
  },
  {
    component: 'ModeToggle',
    file: 'bridge/react/scene-nav-segmented-toggles.tsx',
    reason:
      'the orbit/walk camera-mode segmented toggle extracted from scene-nav-toolbar.tsx; it is only rendered inside SceneNavToolbar, which has its own story, and its DOM is exercised through the scene-nav-toolbar tests, so a separate isolated story would duplicate that coverage (see ADR-0111).',
  },
  {
    component: 'SceneHarnessView',
    file: 'bridge/react/scene-harness-view.tsx',
    reason:
      'requires the WebGPU scene harness and a live R3F Canvas; an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'SceneLighting',
    file: 'bridge/react/scene-lighting.tsx',
    reason:
      'declares Three.js lights inside the R3F Canvas; it has no DOM output to assert in a browser-mode story and is a permanent allowlist candidate (see ADR-0111).',
  },
  {
    component: 'RoofToggle',
    file: 'bridge/react/scene-nav-roof-toggle.tsx',
    reason:
      'the Show roof toggle extracted from scene-nav-toolbar.tsx; it is only rendered inside SceneNavToolbar, whose stories show it in the whole-building and one-floor views, and its DOM is exercised through the scene-nav-toolbar tests, so a separate isolated story would duplicate that coverage (see ADR-0111).',
  },
  {
    component: 'SceneObjectControls',
    file: 'bridge/react/scene-object-controls.tsx',
    reason:
      'the scene-objects group (the close doors and windows control) that sits between the camera presets and the display options, a component of its own that scene-nav-toolbar.tsx renders; it is only rendered inside SceneNavToolbar, which has its own story, and its DOM is exercised through the scene-nav-toolbar tests, so a separate isolated story would duplicate that coverage (see ADR-0111).',
  },
  {
    component: 'ScenePaneShell',
    file: 'bridge/react/scene-pane-shell.tsx',
    reason:
      'the live preview pane wrapper (grab cursor and camera controls hint) split out of live-scene-view.tsx to keep that module under its size budget; it is only rendered inside LiveSceneView, which is itself recorded here, and its DOM is exercised through the scene-pane-shell tests, so a separate isolated story would duplicate that coverage (see ADR-0111).',
  },
  {
    component: 'SceneProxyProjector',
    file: 'bridge/react/scene-proxies.tsx',
    reason:
      'projects scene entities into DOM proxies using the live R3F camera; an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'SceneProxyOverlay',
    file: 'bridge/react/scene-proxy-overlay.tsx',
    reason:
      'DOM overlay positioned from the live scene projection; it requires the R3F scene context, so an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'SceneReadinessBoundary',
    file: 'bridge/react/scene-readiness-boundary.tsx',
    reason:
      "the wrapper that carries the live view's readiness attributes around the canvas; split out of live-scene-view.tsx to keep that module under its size budget. It is only rendered inside LiveSceneView, which is itself recorded here, and it draws nothing of its own, so an isolated story would show an empty box (see ADR-0111).",
  },
  {
    component: 'SceneSessionProvider',
    file: 'bridge/react/scene-session-provider.tsx',
    reason:
      'scene-session context provider that only has meaning wrapping the editor shell and the scene view; an isolated browser-mode story is not feasible, so it is a permanent allowlist candidate (see ADR-0111).',
  },
  {
    component: 'SceneRendererCanvas',
    file: 'bridge/react/scene-renderer-canvas.tsx',
    reason:
      'wraps the R3F Canvas and loads the GPU renderer, which needs a real GPU context; an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'SceneSelection',
    file: 'bridge/react/scene-selection.tsx',
    reason:
      'requires a live R3F Canvas and selection raycasting against the scene; an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'SceneViewToolbar',
    file: 'bridge/react/scene-view-toolbar.tsx',
    reason:
      "wires the live view's grouped session state into SceneNavToolbar; split out of live-scene-view.tsx to keep that module under its size budget. It is only rendered inside LiveSceneView, which is itself recorded here, and the toolbar it renders has its own coverage through the scene-nav-toolbar tests, so a separate isolated story would duplicate that coverage (see ADR-0111).",
  },
  {
    component: 'ClipboardProvider',
    file: 'bridge/react/clipboard-provider.tsx',
    reason:
      'clipboard context provider that renders only its children and has no look of its own; an isolated browser-mode story would show nothing (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'SelectionProvider',
    file: 'bridge/react/selection-provider.tsx',
    reason:
      'selection context provider that only has meaning inside the editor and scene tree; an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'SurfaceSelectionProvider',
    file: 'bridge/react/surface-selection-provider.tsx',
    reason:
      'surface-selection context provider bound to the scene tree; an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'ViewSceneLighting',
    file: 'bridge/react/view-scene-lighting.tsx',
    reason:
      'binds the scene lighting rig to the shared environment session inside the R3F Canvas; it renders only SceneLighting, which has no DOM output, so an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'WalkCameraControls',
    file: 'bridge/react/walk-camera-controls.tsx',
    reason:
      'requires a live R3F Canvas and a Three.js camera; an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },

  // --- editor/commands (command palette + bar; multi-context) -------------
  {
    component: 'CommandPaletteProvider',
    file: 'editor/commands/command-context.tsx',
    reason:
      'a context provider whose only behavior is holding the palette open/closed state for its subtree; an isolated component story would be a contrived wrapper rather than a meaningful render, and it is exercised through the CommandBar and CommandPalette stories that wrap their subjects in it (see ADR-0111).',
  },

  // --- editor/design-system remainder -------------------------------------
  {
    component: 'NotificationProvider',
    file: 'editor/design-system/notifications/use-notifications.tsx',
    reason:
      'a context provider whose only behavior is holding the active notification list and the auto-dismiss timers for its subtree; an isolated component story would be a contrived wrapper rather than a meaningful render, and the visible toast and banner surfaces are covered by the Toast and Banner stories (see ADR-0111).',
  },
  {
    component: 'ThemeProvider',
    file: 'editor/design-system/theme-provider.tsx',
    reason:
      'a context provider whose only behavior is theming its subtree; an isolated component story would be a contrived wrapper rather than a meaningful render, so it stays recorded here at the floor (see ADR-0111).',
  },

  // --- editor/library (networked, reuse the MSW pack handlers) ------------
  {
    component: 'LibraryLauncherPanel',
    file: 'editor/library/library-launcher-panel.tsx',
    reason:
      'a connected orchestrator that wires the furniture-placement, active-tool, and user-asset-source contexts into the launcher; an isolated browser-mode story is not feasible, so it stays recorded here at the floor (see ADR-0111).',
  },

  // --- editor/paint -------------------------------------------------------
  {
    component: 'BrickSizeFields',
    file: 'editor/paint/brick-size-fields.tsx',
    reason:
      'the brick size list and the length fields that CladdingValues shows for a brick bond; the FlemishBond and OlderBrick stories of Editor/CladdingValues show them, so a story of their own would show the same picture twice (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'CladdingSizeField',
    file: 'editor/paint/cladding-size-field.tsx',
    reason:
      'the one length field that CladdingValues shows for the size of a cladding; the stories of Editor/CladdingValues show it for stone, siding, and brick, so a story of its own would show the same picture twice (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'ColorChoices',
    file: 'editor/paint/color-choices.tsx',
    reason:
      'the search field and the color chips that the color picker is made of; the Editor/ColorPicker story shows them in each of their states, so a story of their own would show the same picture twice (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'PerceivedColorAndFinish',
    file: 'editor/paint/perceived-color-and-finish.tsx',
    reason:
      'pairs PerceivedColorReadout, which draws nothing without a live scene sample, with FinishPicker, which has its own stories; an isolated story would only repeat those.',
  },

  // --- editor/plan (inspectors, editors, overlays) ------------------------
  {
    component: 'FinishStatus',
    file: 'editor/plan/finish-status.tsx',
    reason:
      'the one status line of a Finish section; the StoryWithWallsOfTheirOwn and WallThatFollowsItsRoom stories of Editor/WallFinishSection and the WallsWithFacesOfTheirOwn story of Editor/RoomFinishSection show it, so a story of its own would show the same picture twice (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'ActiveToolPointerHost',
    file: 'editor/plan/active-tool-pointer-host.tsx',
    reason:
      'renders nothing: it runs the active tool entry pointer-handler hook and writes the handlers to a ref the plan pointer chain reads, so an isolated story would have nothing to show; its behavior is covered by active-tool-pointer-host.test.tsx (see ADR-0111).',
  },
  {
    component: 'CandidateDot',
    file: 'editor/plan/candidate-marker.tsx',
    reason:
      'a small absolutely positioned dot that only has meaning laid over the plan overlay at a screen point; alone it is a few pixels on an empty page, so an isolated story would be a contrived wrapper, and it is exercised by the plan authoring tests through its test id (see ADR-0111).',
  },
  {
    component: 'EntityProxy',
    file: 'editor/plan/entity-proxy.tsx',
    reason:
      'an invisible accessibility overlay proxy with no standalone visual to snapshot; its keyboard selection behavior is covered by entity-proxy.test.tsx, so it stays recorded here rather than forcing a contrived visual story (see ADR-0111).',
  },
  {
    component: 'OpeningControls',
    file: 'editor/plan/opening-controls.tsx',
    reason:
      'the flip hinge, facing (swap sash sides on a hung window), and remove buttons split out of opening-inspector.tsx to keep that module under its size budget; it is only rendered inside OpeningInspector, whose story shows it, and its DOM is exercised through the opening inspector tests, so a separate isolated story would duplicate that coverage (see ADR-0111).',
  },
  {
    component: 'HandleLayer',
    file: 'editor/plan/handle-layer.tsx',
    reason:
      'the handle buttons of the selected element, split out of plan-overlay.tsx to keep that module under its size budget; it is only rendered inside PlanOverlay, and its buttons are shown by the element-handle-proxies story and exercised by the plan overlay tests (see ADR-0111).',
  },
  {
    component: 'PlanOverlay',
    file: 'editor/plan/plan-overlay.tsx',
    reason:
      'positions DOM proxies over the live plan view; it requires the scene projection context, so an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'ProxyListbox',
    file: 'editor/plan/proxy-listbox.tsx',
    reason:
      'the invisible listbox that holds the plan overlay proxies, split out of plan-overlay.tsx to keep that module under its size budget; it is only rendered inside PlanOverlay and has no standalone visual, and its keyboard and empty-floor behavior is covered by the plan overlay tests (see ADR-0111).',
  },
  {
    component: 'PlanView',
    file: 'editor/plan/plan-view.tsx',
    reason:
      'renders the plan canvas and reads eight editor contexts; it requires the full editor provider tree, so an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'FinishAreaFields',
    file: 'editor/plan/finish-area-fields.tsx',
    reason:
      'the name of the chosen area, with the heights and the walls of a band or the corners of an outline, and the diagram of either, drawn only below the list of areas, so the stories of the finish areas section show them (see ADR-0111).',
  },
  {
    component: 'FinishAreaParts',
    file: 'editor/plan/finish-area-parts.tsx',
    reason:
      'the parts of the chosen area, drawn only among the fields of that area, so the stories of the finish areas section show them (see ADR-0111).',
  },
  {
    component: 'AddShapeMenu',
    file: 'editor/plan/add-shape-menu.tsx',
    reason:
      'the button that lists the shapes of a new area or a new part, drawn only in the finish areas section, so the stories of that section show it (see ADR-0111).',
  },
  {
    component: 'FinishAreaWalls',
    file: 'editor/plan/finish-area-walls.tsx',
    reason:
      'the walls of the band of the chosen area, drawn only among the fields of that area, so the stories of the finish areas section show them (see ADR-0111).',
  },
  {
    component: 'OneWallField',
    file: 'editor/plan/one-wall-field.tsx',
    reason:
      'the choice of the one wall of a part, drawn only among the fields of a chosen area, so the CustomShapeWithItsDiagram story of the finish areas section shows it (see ADR-0111).',
  },
  {
    component: 'CeilingPartFields',
    file: 'editor/plan/finish-area-ceiling.tsx',
    reason:
      'the fields of a part on the ceiling, drawn only among the fields of a chosen area, so the BorderOnACeiling and DivisionOfACeiling stories of the finish areas section show them (see ADR-0111).',
  },
  {
    component: 'CeilingDiagram',
    file: 'editor/plan/ceiling-diagram.tsx',
    reason:
      'the drawing of a ceiling with the shape of one part, drawn only below the fields of that part, so the BorderOnACeiling and DivisionOfACeiling stories of the finish areas section show it (see ADR-0111).',
  },
  {
    component: 'HandleDiagram',
    file: 'editor/plan/handle-diagram.tsx',
    reason:
      'the frame with the handles that the wall diagram and the ceiling diagram share, which draws nothing of its own without one of them, so the CustomShapeWithItsDiagram story of the finish areas section shows it (see ADR-0111).',
  },
  {
    component: 'FinishAreaOutline',
    file: 'editor/plan/finish-area-outline.tsx',
    reason:
      'the wall and the corners of an outline, drawn only among the fields of a chosen area, so the CustomShapeWithItsDiagram story of the finish areas section shows them (see ADR-0111).',
  },
  {
    component: 'FinishAreaDiagram',
    file: 'editor/plan/finish-area-diagram.tsx',
    reason:
      'the diagram of a part on one wall and the buttons to its other walls, drawn only among the fields of a chosen area; the CustomShapeWithItsDiagram story of the finish areas section shows the diagram, and the wall inspector tests exercise the buttons (see ADR-0111).',
  },
  {
    component: 'AlongField / HeightField',
    file: 'editor/plan/place-fields.tsx',
    reason:
      'a place along a wall and a height, each a measure field with its own origins, drawn only among the fields of a chosen area, so the stories of the finish areas section show them (see ADR-0111).',
  },
  {
    component: 'MeasureField',
    file: 'editor/plan/measure-field.tsx',
    reason:
      'a length field with the place that it is measured from, drawn only among the fields of a chosen area, so the stories of the finish areas section show it (see ADR-0111).',
  },
  {
    component: 'InsideFinishControls',
    file: 'editor/plan/inside-finish-controls.tsx',
    reason:
      'the controls that finish the walls of a room or one whole side of a wall, drawn only under a letter of the Finish section of a wall, so the WallThatStartsOnItsRoom story of that section shows them (see ADR-0111).',
  },
  {
    component: 'OwnWallFaces',
    file: 'editor/plan/own-wall-faces.tsx',
    reason:
      'the count of the wall faces with a finish of their own and the button that resets them, drawn only below the wall pickers of the Finish section of a room, so the WallsWithFacesOfTheirOwn story of that section shows them (see ADR-0111).',
  },
  {
    component: 'StoryCladdingActions',
    file: 'editor/plan/story-cladding-actions.tsx',
    reason:
      'the actions on the cladding of a story, drawn only below the Outside controls of the Finish section, so the StoryWithWallsOfTheirOwn story of that section shows them (see ADR-0111).',
  },
  {
    component: 'FollowsOwner',
    file: 'editor/plan/follows-owner-test-support.tsx',
    reason:
      'a test harness that renders a field again with each value of its test owner so the live field tests can follow it; it is test support rather than a product component, so a story of it would be a contrived wrapper (see ADR-0111).',
  },
  {
    component: 'PlanPressChoosers',
    file: 'editor/plan/plan-press-choosers-test-support.tsx',
    reason:
      'a test harness with buttons that arm a chair and a window as the library panel and the opening chooser do, so the plan press tests can choose what to place; it is test support rather than a product component, so a story of it would be a contrived wrapper (see ADR-0111).',
  },
  {
    component: 'PlanHarness',
    file: 'editor/plan/plan-view-wall-harness-test-support.tsx',
    reason:
      'a test harness that wraps the plan view in the full editor provider tree under the wall tool so the wall tests can mount it; it renders PlanView, which has no isolated story, so a story of the harness would be a contrived wrapper around an untestable subject (see ADR-0111).',
  },
  {
    component: 'ActiveToolStatus',
    file: 'editor/tools/active-tool-status-test-support.tsx',
    reason:
      'a test harness that shows the name of the armed tool as text so the tool tests can read it; it is test support rather than a product component, so a story of it would be a contrived wrapper (see ADR-0111).',
  },
  {
    component: 'ElementInspectorScene',
    file: 'editor/elements/element-inspector-scene-test-support.tsx',
    reason:
      'a test harness that mounts the element inspector over a scene so the inspector tests can select elements; it is test support rather than a product component, so a story of it would be a contrived wrapper (see ADR-0111).',
  },
  {
    component: 'BaySidePair',
    file: 'editor/elements/bay/bay-side-lock.tsx',
    reason:
      'the two side lengths of a canted bay with the lock button between them, drawn only by the size fields of the bay inspector; the stories of the size fields show the lock on and off (see ADR-0111).',
  },
  {
    component: 'OpeningToolChips',
    file: 'editor/elements/opening/opening-tool-chips.tsx',
    reason:
      'the Door and Window chips of the opening tool, drawn inside the radio group of the Tools panel, so the tools-panel story shows them; a chip outside its group has no roving tab stop to show, and an isolated story would be a contrived wrapper (see ADR-0111).',
  },
  {
    component: 'RoofFormButtons',
    file: 'editor/elements/roof/roof-form-buttons.tsx',
    reason:
      'the form buttons that the roof inspector and the porch inspector share; the stories of the roof inspector and of the porch roof form show them in both places (see ADR-0111).',
  },
  {
    component: 'ScopeAreas',
    file: 'editor/elements/scope-areas.tsx',
    reason:
      'joins the list of areas to the project, the surface selection, and the plan of a selected room or wall; the AreasOfTheRoomFromAWall and BaseUnderShingles stories of the wall inspector show it (see ADR-0111).',
  },
  {
    component: 'StairToolChip',
    file: 'editor/elements/stair/stair-tool-chip.tsx',
    reason:
      'the Stairs chip of the stair tool, drawn inside the radio group of the Tools panel, so the tools-panel story shows it; a chip outside its group has no roving tab stop to show, and an isolated story would be a contrived wrapper (see ADR-0111).',
  },
  {
    component: 'SnapPreferencesProvider',
    file: 'editor/plan/snap-preferences-provider.tsx',
    reason:
      'a context provider whose only behavior is holding the snap-preferences store for its subtree; an isolated component story would be a contrived wrapper rather than a meaningful render, and it is exercised through the snap-panel story that wraps its subject in it (see ADR-0111).',
  },

  // --- editor/shell -------------------------------------------------------
  {
    component: 'EditorShell',
    file: 'editor/shell/editor-shell.tsx',
    reason:
      'composes the entire editor across twelve contexts and a live scene pane; it requires the full editor provider tree, so an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'ScenePane',
    file: 'editor/shell/scene-pane.tsx',
    reason:
      'hosts the live R3F scene canvas and the full scene provider tree; an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'ShellProviders',
    file: 'editor/shell/shell-providers.tsx',
    reason:
      "the editor shell's provider pyramid and keybinding layer; they only have meaning wrapping the whole shell, so an isolated browser-mode story is not feasible and it is a permanent allowlist candidate (see ADR-0111).",
  },
  {
    component: 'ShellHarness',
    file: 'editor/shell/shell-tool-harness-test-support.tsx',
    reason:
      'a test harness that mounts the shell providers over test-made stores with a reader of what the shell holds, so the shell tool tests can mount it; it is test support rather than a product component, so a story of it would be a contrived wrapper (see ADR-0111).',
  },
  {
    component: 'PlanLiveRegion',
    file: 'editor/shell/plan-live-region-test-support.tsx',
    reason:
      'speaks what a tool asked the plan to say, as the plan overlay does, so the inspector tests can mount it beside the inspector; it is test support rather than a product component, so a story of it would be a contrived wrapper (see ADR-0111).',
  },
  {
    component: 'PaintTarget',
    file: 'editor/shell/paint-target-test-support.tsx',
    reason:
      'moves the paint target with the selection as the shell does and renders nothing, so the inspector tests can mount it beside the inspector; it is test support rather than a product component, so a story of it would be a contrived wrapper (see ADR-0111).',
  },
  {
    component: 'ToolRail',
    file: 'editor/shell/tool-rail.tsx',
    reason:
      'assembles the tool rail from the editor-session, scene-graph, active-floor, active-tool, and environment-session contexts; it requires the full editor provider tree, so an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },

  // --- editor/tools -------------------------------------------------------
  {
    component: 'ActiveToolProvider',
    file: 'editor/tools/active-tool-provider.tsx',
    reason:
      'a context provider whose only behavior is holding the active-tool selection for its subtree; an isolated component story would be a contrived wrapper rather than a meaningful render, and it is exercised through the tools-panel story that wraps its subject in it (see ADR-0111).',
  },
  {
    component: 'EditLayerProvider',
    file: 'editor/tools/edit-layer-provider.tsx',
    reason:
      'a context provider whose only behavior is holding the active edit-layer selection for its subtree; an isolated component story would be a contrived wrapper rather than a meaningful render, and it is exercised through the edit-layer-panel story that wraps its subject in it (see ADR-0111).',
  },
  {
    component: 'ToolChip',
    file: 'editor/tools/tool-chip.tsx',
    reason:
      'the standard chip of the Tools panel, drawn once per registered tool inside the radio group of the Tools panel, so the tools-panel story shows it; a chip outside its group has no roving tab stop to show, and an isolated story would be a contrived wrapper (see ADR-0111).',
  },
  {
    component: 'ToolFeedbackProvider',
    file: 'editor/tools/tool-feedback-provider.tsx',
    reason:
      'a context provider whose only behavior is holding the active tool feedback for its subtree and emptying it when the tool changes; an isolated component story would be a contrived wrapper rather than a meaningful render, and the notice it carries is exercised by the plan and roof tool tests (see ADR-0111).',
  },

  // --- editor/viewport ----------------------------------------------------
  {
    component: 'ViewModeViewport',
    file: 'editor/viewport/view-mode-viewport.tsx',
    reason:
      'switches between the plan view and the live scene pane; it requires the full editor provider tree, so an isolated browser-mode story is not feasible (permanent allowlist candidate, see ADR-0111).',
  },
  {
    component: 'ViewModeProvider',
    file: 'editor/viewport/view-mode.tsx',
    reason:
      'a context provider whose only behavior is holding the view-mode (plan, split, or preview) state for its subtree; an isolated component story would be a contrived wrapper rather than a meaningful render, and it is exercised through the command-palette story that wraps its subject in it (see ADR-0111).',
  },
]
