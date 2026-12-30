import { useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  ActiveFloorContext,
  createEnvironmentSessionStore,
  createPerceivedColorStore,
  createScenePlacementStore,
  createSceneSessionStore,
  createSurfaceSelectionStore,
  EnvironmentSessionProvider,
  followActiveFloor,
  PerceivedColorProvider,
  ScenePlacementProvider,
  SceneSessionProvider,
  SurfaceSelectionProvider,
  useActiveFloorStore,
  useEditorSession,
  useEnvironmentSessionStore,
  useSelection,
  useSettingsService,
} from '../../bridge'
import { openingEnvironmentFor, openingStyleFor, sceneGraphForFloor } from '../../core'
import {
  CommandPalette,
  CommandPaletteProvider,
  createCommandSet,
  useCommandContext,
  useCommandPalette,
  useKeybindings,
} from '../commands'
import { ChimneyToolProvider } from '../elements/chimney/chimney-tool-rotation'
import { useStepsInTheWayToast } from '../elements/porch/use-steps-in-the-way-toast'
import { useEntitySurfaceBridge } from '../paint/use-entity-surface-bridge'
import { OPEN_IN_DRAFTING_SETTING } from '../environment/open-in-drafting-setting'
import { RoofToolShapeProvider } from '../elements/roof/roof-tool-shape-provider'
import { FurniturePlacementProvider } from '../plan/furniture-placement-context'
import { OpeningToolProvider } from '../plan/opening-tool-context'
import { PLAN_HEIGHT, PLAN_WIDTH } from '../plan/plan-scene'
import {
  createSnapPreferencesStore,
  type SnapPreferencesStore,
} from '../plan/snap-preferences-store'
import { useSnapPreferencesStore } from '../plan/snap-preferences-context'
import { SnapPreferencesProvider } from '../plan/snap-preferences-provider'
import { useEndOfToolSentence } from '../plan/use-end-of-tool-sentence'
import { useEscapeToSelect } from '../plan/use-escape-to-select'
import { useSelectionScopedToSelectTool } from '../tools/use-selection-scoped-to-select-tool'
import { UnderlayProvider } from '../plan/use-underlay'
import { useElementKinds } from '../plan/element-kinds-context'
import { planFitBounds } from '../plan/fit'
import { ViewportProvider, type ViewportInitialContent } from '../plan/viewport-context'
import { PointerReadoutProvider } from '../plan/pointer-readout'
import { ViewModeProvider, usePlanShown, useViewMode } from '../viewport/view-mode'
import { ViewOverlayProvider } from '../viewport/view-overlay-context'
import { ToastRegion, useNotifications } from '../design-system'
import { DEFAULT_TOOL, useActiveTool } from '../tools/active-tool-context'
import { ArmedToolSessionHost } from '../tools/armed-tool-session'
import { ToolFeedbackProvider } from '../tools/tool-feedback-provider'
import {
  useArmedToolKeepsSelection,
  useArmedToolPlacesInScene,
} from '../tools/use-armed-tool-keeps-selection'
import { ScenePlacementLink } from './scene-placement-link'

interface ShellCommandHandlers {
  onSave?: (() => void) | undefined
  onOpenSettings?: (() => void) | undefined
}

// A render-nothing layer that assembles the command context from the editor
// hooks and registers the global keybindings (undo/redo/delete/deselect/palette).
function KeybindingLayer({ onSave, onOpenSettings }: ShellCommandHandlers) {
  const palette = useCommandPalette()
  const view = useViewMode()
  const snapStore = useSnapPreferencesStore()
  const environment = useEnvironmentSessionStore()
  const commands = useMemo(
    () => createCommandSet({ view, snapStore, environment, onSave, onOpenSettings }),
    [view, snapStore, environment, onSave, onOpenSettings],
  )
  const context = useCommandContext(palette.open)
  useKeybindings(commands, context)
  return null
}

// A render-nothing layer that clears the selection when the active floor changes. It listens to the
// store directly, so the clear runs inside the switch and a selection made after it in the same batch stays.
function FloorSwitchSelectionClearer() {
  const selection = useSelection()
  const activeFloorStore = useActiveFloorStore()
  useEffect(() => {
    return activeFloorStore.subscribe(() => {
      selection.clear()
    })
  }, [activeFloorStore, selection])
  return null
}

const REMOVED_FLOOR_TOAST_ID = 'removed-floor'

// A render-nothing layer that moves to a floor that exists when the active floor is removed. Its
// message replaces the one before it, which would name a floor that is no longer shown.
function RemovedFloorFollower() {
  const session = useEditorSession()
  const activeFloorStore = useActiveFloorStore()
  const { info } = useNotifications()
  useEffect(() => {
    return followActiveFloor(session, activeFloorStore, ({ name }) => {
      info(`The floor you were on was removed. Now showing ${name}.`, {
        id: REMOVED_FLOOR_TOAST_ID,
      })
    })
  }, [session, activeFloorStore, info])
  return null
}

// A render-nothing layer that says when an edit makes the house run into porch steps. It sits in the
// shell so that it hears every edit, whichever tool, field, or paste made it.
function StepsInTheWaySayer() {
  useStepsInTheWayToast()
  return null
}

// A render-nothing layer that returns to Select when the plan is hidden while a tool works on the
// selected element and places only on the plan. Such a tool takes its presses on the plan and
// unmounts with it, so it cannot leave by itself. A tool that places in the 3D pane stays armed.
function HiddenPlanToolDisarmer() {
  const { setTool } = useActiveTool()
  const armedToolKeepsSelection = useArmedToolKeepsSelection()
  const armedToolPlacesInScene = useArmedToolPlacesInScene()
  const planShown = usePlanShown()
  useEffect(() => {
    if (armedToolKeepsSelection && !armedToolPlacesInScene && !planShown) setTool(DEFAULT_TOOL)
  }, [armedToolKeepsSelection, armedToolPlacesInScene, planShown, setTool])
  return null
}

// A render-nothing layer that drops the selection when a tool that does not keep it is armed. It sits
// in the shell, not the plan, so it also runs while the plan is hidden.
function SelectionScopeKeeper() {
  const { tool } = useActiveTool()
  useSelectionScopedToSelectTool(tool, useSelection())
  return null
}

// A render-nothing layer that sets the active paint surface from the selection, so clicking
// a piece on the plan also chooses what to paint (see `paintTargetForSelection`).
function EntitySurfaceBridge() {
  useEntitySurfaceBridge()
  return null
}

// A render-nothing layer that ends a tool sentence under Select. It sits in the shell so that it also
// runs while no plan is mounted.
function ToolSentenceEnder() {
  useEndOfToolSentence()
  return null
}

// A render-nothing layer that returns an armed tool to Select on Escape. It sits in the shell so that
// Escape ends the tool in every view, the 3D-only view included.
function EscapeToSelect() {
  useEscapeToSelect(useActiveTool())
  return null
}

// The snap preferences store over the settings of the tree, made once for each settings service.
function useSnapPreferencesStoreOfSettings(): SnapPreferencesStore {
  const settings = useSettingsService()
  return useMemo(() => createSnapPreferencesStore(settings), [settings])
}

interface ProviderLayerProps extends ShellCommandHandlers {
  children: ReactNode
}

// The store of what the armed tool asks of the 3D pane, made once, around the session host so the
// armed tool's session reads it too. The layer that fills it from that session sits inside the host.
function ScenePlacementLayer({ children }: { children: ReactNode }) {
  const scenePlacement = useMemo(() => createScenePlacementStore(), [])
  return (
    <ScenePlacementProvider store={scenePlacement}>
      <ArmedToolSessionHost>
        <ScenePlacementLink />
        {children}
      </ArmedToolSessionHost>
    </ScenePlacementProvider>
  )
}

/**
 * The stores the frame's panels share, and the render-nothing layers that ride them.
 * Each store is created once: the surface selection joins the paint inspector to the
 * viewport, the perceived color joins that viewport's sampler to the inspector
 * readout, and the environment session joins the tool rail's Environment panel to the
 * 3D viewport. The scene session joins the 3D viewport's session state to a store that
 * outlives the preview subtree's unmount on a view-mode switch (ADR-0170).
 */
function SessionStateProviders({ onSave, onOpenSettings, children }: ProviderLayerProps) {
  const surfaceSelection = useMemo(() => createSurfaceSelectionStore(), [])
  const session = useEditorSession()
  const settings = useSettingsService()
  // Created one time for each opened project: a later edit of the site must not move the light,
  // and the open in drafting setting is read once at mount, so a later change of it leaves the open view's style alone.
  const [environmentSession] = useState(() => {
    const { site, openingLight } = session.getProject()
    return createEnvironmentSessionStore({
      ...openingEnvironmentFor(site, session.getSceneGraph(), openingLight),
      style: openingStyleFor(settings.get(OPEN_IN_DRAFTING_SETTING)),
    })
  })
  const perceivedColor = useMemo(() => createPerceivedColorStore(), [])
  const sceneSession = useMemo(() => createSceneSessionStore(), [])
  return (
    <>
      <ToastRegion />
      <SurfaceSelectionProvider store={surfaceSelection}>
        <EntitySurfaceBridge />
        <FloorSwitchSelectionClearer />
        <RemovedFloorFollower />
        <StepsInTheWaySayer />
        <HiddenPlanToolDisarmer />
        <SelectionScopeKeeper />
        <ToolSentenceEnder />
        <EscapeToSelect />
        <PerceivedColorProvider store={perceivedColor}>
          <EnvironmentSessionProvider store={environmentSession}>
            <KeybindingLayer onSave={onSave} onOpenSettings={onOpenSettings} />
            <CommandPalette />
            <SceneSessionProvider store={sceneSession}>
              <ScenePlacementLayer>{children}</ScenePlacementLayer>
            </SceneSessionProvider>
          </EnvironmentSessionProvider>
        </PerceivedColorProvider>
      </SurfaceSelectionProvider>
    </>
  )
}

// The viewport frames the content that is already drawn, read once at mount from the
// non-reactive getters: a later edit of the scene must not re-render the provider pyramid.
function useInitialViewportContent(): ViewportInitialContent {
  const session = useEditorSession()
  const activeFloorStore = useContext(ActiveFloorContext)
  const kinds = useElementKinds()
  if (activeFloorStore === null) {
    throw new Error('ShellProviders must be used within an ActiveFloorProvider')
  }
  const [initialContent] = useState<ViewportInitialContent>(() => {
    const activeFloorGraph = sceneGraphForFloor(
      session.getSceneGraph(),
      activeFloorStore.getActiveFloorId(),
    )
    return {
      bounds: planFitBounds(activeFloorGraph, kinds),
      size: { width: PLAN_WIDTH, height: PLAN_HEIGHT },
    }
  })
  return initialContent
}

/**
 * The editor's provider pyramid, wrapped around whatever frame it is given. The
 * command-palette provider sits outermost so the keybinding layer, the command bar,
 * and the palette dialog share one open/close state. The snap preferences store is
 * created here once for each settings service and read by the keybinding layer, the
 * command palette, the snap panel, and the plan's snapping. The preferences are kept
 * through the settings of the tree, so the settings of the application keep them across a
 * reload, and a tree with no settings above it keeps them in memory. The underlay
 * and opening-tool providers wrap the frame so the shared underlay state and the
 * opening placement type reach the canvas glue and the inspector and tools panels from
 * one source. The viewport provider reads the active floor's already-drawn walls and
 * rooms so a document that opens with content already on it frames that content
 * instead of the default scale. That read happens once, at mount, straight off the
 * session and active-floor store's non-reactive getters: later scene-graph mutations
 * must not re-render this whole provider pyramid just to recompute a value the
 * viewport only ever consumes on its first render.
 */
export function ShellProviders({ onSave, onOpenSettings, children }: ProviderLayerProps) {
  const snapPreferences = useSnapPreferencesStoreOfSettings()
  const initialContent = useInitialViewportContent()
  return (
    <CommandPaletteProvider>
      <SnapPreferencesProvider store={snapPreferences}>
        <ViewModeProvider>
          <ViewOverlayProvider>
            <ViewportProvider initialContent={initialContent}>
              <PointerReadoutProvider>
                <UnderlayProvider>
                  <OpeningToolProvider>
                    <ChimneyToolProvider>
                      <ToolFeedbackProvider>
                        <FurniturePlacementProvider>
                          <RoofToolShapeProvider>
                            <SessionStateProviders onSave={onSave} onOpenSettings={onOpenSettings}>
                              {children}
                            </SessionStateProviders>
                          </RoofToolShapeProvider>
                        </FurniturePlacementProvider>
                      </ToolFeedbackProvider>
                    </ChimneyToolProvider>
                  </OpeningToolProvider>
                </UnderlayProvider>
              </PointerReadoutProvider>
            </ViewportProvider>
          </ViewOverlayProvider>
        </ViewModeProvider>
      </SnapPreferencesProvider>
    </CommandPaletteProvider>
  )
}
