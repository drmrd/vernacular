import { useEffect, useMemo, useState } from 'react'
import {
  ActiveFloorProvider,
  AssetRegistryProvider,
  ClipboardProvider,
  EditorSessionProvider,
  harnessRevisit,
  SceneHarnessView,
  SelectionProvider,
} from '../bridge'
import {
  ActiveToolProvider,
  EditLayerProvider,
  DiscardDialog,
  EditorShell,
  initialToolForProject,
} from '../editor'
import { AppSettings, type AppSettingsProps } from './app-settings'
import { AssetProviders } from './asset-providers'
import { createHarnessAssetRegistry } from './create-asset-library-registry'
import { portsAreDurable, type BuiltSessionPorts } from './create-session-ports'
import { NotificationProvider, ThemeProvider } from '../editor/design-system'
import { DEFAULT_DRAFTING_BACKDROP } from '../editor/plan/drafting-backdrop'
import { DEFAULT_GHOST_COLOR } from '../editor/plan/ghost-color'
import { probeStorageCapabilities, type AssetCache, type StorageCapabilities } from '../storage'
import type { DocumentHandle, SessionPorts } from '../session'
import { type FinishRegion, type SurfaceTreatment } from '../core'
import {
  harnessEnvironmentState,
  harnessQualityLevel,
  resolveHarnessScene,
} from './harness-environment'
import { resolveHarnessFinishRegions } from './harness-finish-regions'
import { resolveHarnessPaint } from './harness-paint'
import type { AddressBar } from './address-bar'
import { ProjectsScreen, type ProjectsScreenProps } from './projects-screen'
import type { PageScreen } from './resolve-place'
import { useLeaveWarningGuard } from './use-before-unload-guard'
import { useFlushOnHidden } from './use-flush-on-hidden'
import type { HistoryNavigation } from './use-history-navigation'
import { useDegradedStorageBanner } from './use-degraded-storage-banner'
import { useProjectBoot } from './use-project-boot'
import { useRecoveryCopyNotice } from './use-recovery-copy-notice'
import { useSessionKey } from './use-session-key'
import { useStaleSaveNotice } from './use-stale-save-notice'
import { useDiscardPrompt } from './use-discard-prompt'
import type { RunFlow } from './use-open-project'
import { requestedDesignLanguage, searchParam, searchParams } from './url-seams'
import { useWorkspaceState } from './use-workspace-state'
import './boot-loading.css'

export type { BuiltSessionPorts } from './create-session-ports'

// Test-only render-harness seam. When `?fixture=scene-harness` is present the app
// mounts the deterministic three-dimensional render harness instead of the editor, so
// the Playwright visual baseline boots a fixed scene with no storage, autosave, or
// editor chrome in the frame. A normal page load never carries this parameter, so it
// is a no-op for real users (mirrors the `e2e-storage` hook in src/main.tsx).
const SCENE_HARNESS_FIXTURE = 'scene-harness'

function requestedFixture(): string | null {
  return searchParam('fixture')
}

interface HarnessFinishes {
  paint: Record<string, SurfaceTreatment> | undefined
  finishRegions?: readonly FinishRegion[]
}

function requestedHarnessFinishes(): HarnessFinishes {
  const paint = resolveHarnessPaint(searchParam('paint'))
  const divided = resolveHarnessFinishRegions(searchParam('regions'))
  if (divided === undefined) return { paint }
  return { paint: { ...paint, ...divided.paint }, finishRegions: divided.regions }
}

export interface AppProps {
  /** Injected ports (tests, stories). When set, nothing is resolved. */
  ports?: SessionPorts
  /** Builds the ports. Defaults to the builder of the application. */
  resolvePorts?: () => Promise<BuiltSessionPorts>
  /** The pool of the user's library. Defaults to the built one, or in memory under `ports`. */
  libraryAssets?: AssetCache
  /** The address bar. Defaults to the one of the window, or one in memory under `ports`. */
  address?: AddressBar
  /** The port of the user settings (tests). Defaults to the settings that this browser keeps. */
  settings?: AppSettingsProps['port']
}

export function App(props: AppProps) {
  if (requestedFixture() === SCENE_HARNESS_FIXTURE) {
    return <SceneHarnessApp />
  }
  // The notification provider wraps AppWorkspace (not a tree inside EditorWorkspace) so every emit
  // site sits under it: the storage check in AppWorkspace's body and the file-op hooks in
  // EditorWorkspace's body both run above their returned trees, so the provider must be their ancestor.
  return (
    <AppSettings port={props.settings}>
      <NotificationProvider>
        {/* Above the workspace, so a copy outlives the editor and the open project. */}
        <ClipboardProvider>
          <AppWorkspace {...props} />
        </ClipboardProvider>
      </NotificationProvider>
    </AppSettings>
  )
}

function SceneHarnessApp() {
  // Made once: a registry made on each render would start the texture load again.
  const registry = useMemo(() => createHarnessAssetRegistry(globalThis.fetch.bind(globalThis)), [])
  // The `?scene=` param names either a harness geometry fixture or a named
  // environment state; see resolveHarnessScene in harness-environment.ts for the
  // shared keyspace and resolution precedence between the two.
  const sceneParam = searchParam('scene')
  const environment = harnessEnvironmentState(sceneParam)
  const revisit = useMemo(() => harnessRevisit(searchParams()) ?? undefined, [])
  return (
    <AssetRegistryProvider registry={registry}>
      <SceneHarnessView
        {...requestedHarnessFinishes()}
        scene={resolveHarnessScene(sceneParam ?? undefined)}
        environment={environment}
        backdrop={DEFAULT_DRAFTING_BACKDROP}
        ghostColor={DEFAULT_GHOST_COLOR}
        revisit={revisit}
        quality={harnessQualityLevel(searchParam('quality'))}
      />
    </AssetRegistryProvider>
  )
}

function AppWorkspace(props: AppProps) {
  const boot = useProjectBoot(props)
  const { navigation, libraryAssets, ports } = boot
  const { screen } = navigation
  const capabilities = useStorageCapabilities()
  useStaleSaveNotice(navigation.handle)
  useRecoveryCopyNotice(navigation.handle)
  useDegradedStorageBanner(durabilityOfWork(navigation.handle, ports), capabilities)
  // Lives above the editor, which unmounts while the page shows over the open project.
  const [offeredRecovery] = useState(() => new WeakSet<DocumentHandle>())

  if (screen?.kind === 'projects') {
    return pageOverProjectView(navigation, screen, { ports, libraryAssets })
  }
  if (screen === null || ports === null || libraryAssets === null || capabilities === null) {
    return bootLoadingView()
  }

  return (
    <EditorWorkspace
      handle={screen.handle}
      runFlow={navigation.runFlow}
      libraryAssets={libraryAssets}
      ports={ports}
      capabilities={capabilities}
      offeredRecovery={offeredRecovery}
      showProjects={navigation.showProjects}
    />
  )
}

// Whether the work lives beyond the tab: the open project's durability, or with none open, the
// workspace's, so the empty Projects page of a temporary workspace says so too. Null until the
// ports are ready.
function durabilityOfWork(
  handle: DocumentHandle | null,
  ports: SessionPorts | null,
): Pick<DocumentHandle, 'durable'> | null {
  if (handle !== null) return handle
  return ports === null ? null : { durable: portsAreDurable(ports) }
}

// The page in place of the editor. A project that stays open under it keeps its leave and flush
// guards, since the editor that mounts them otherwise is not mounted.
function pageOverProjectView(
  navigation: HistoryNavigation,
  screen: PageScreen,
  stores: Pick<ProjectsScreenProps, 'ports' | 'libraryAssets'>,
) {
  const { handle } = navigation
  return (
    <>
      {handle === null ? null : <LeaveGuards handle={handle} />}
      <ProjectsScreen navigation={navigation} screen={screen} {...stores} />
    </>
  )
}

// Warns before the tab closes with work that is unsaved or held only by this tab, and writes when
// the tab is hidden.
function LeaveGuards({ handle }: { readonly handle: DocumentHandle }) {
  useLeaveWarningGuard(handle)
  useFlushOnHidden(handle)
  return null
}

// Storage capabilities are a fixed property of the host environment, so probe
// once at mount and reuse the result both to choose the text of the storage
// banner and to gate the open-folder control. Resolves to null until the probe
// completes.
function useStorageCapabilities(): StorageCapabilities | null {
  const [capabilities, setCapabilities] = useState<StorageCapabilities | null>(null)
  useEffect(() => {
    let cancelled = false
    void probeStorageCapabilities().then((probed) => {
      if (cancelled) {
        return
      }
      setCapabilities(probed)
    })
    return () => {
      cancelled = true
    }
  }, [])
  return capabilities
}

// The pre-shell placeholder while the ports or the project are still resolving.
function bootLoadingView() {
  return (
    <ThemeProvider designLanguage={requestedDesignLanguage()}>
      <main className="boot-loading" aria-label="Loading">
        <p role="status">Loading project...</p>
      </main>
    </ThemeProvider>
  )
}

export interface EditorWorkspaceProps {
  handle: DocumentHandle
  runFlow: RunFlow
  libraryAssets: AssetCache
  /** The ports of the latest render, for the list of recent projects. */
  ports: SessionPorts
  capabilities: StorageCapabilities
  /** The handles whose recovered work was offered already; each is offered once over remounts. */
  offeredRecovery?: WeakSet<DocumentHandle>
  /** Shows the Projects page over the open project. */
  showProjects?: () => void
}

export function EditorWorkspace(props: EditorWorkspaceProps) {
  const { session } = props.handle
  const ws = useWorkspaceState(props)
  const projectName = session.getProject().meta.name
  const prompt = useDiscardPrompt(ws, projectName)
  // Remount the tool provider when a new handle brings a new session (mid-session New,
  // Open, or restore) so a fresh empty project re-arms the wall tool (#351), keeping
  // the #318 initial-tool decision in sync past the very first mount.
  const sessionKey = useSessionKey(session)

  return (
    <ThemeProvider designLanguage={requestedDesignLanguage()}>
      <EditorSessionProvider session={session}>
        <AssetProviders handle={props.handle} library={ws.assetLibrary}>
          <SelectionProvider store={ws.selection}>
            <ActiveFloorProvider store={ws.activeFloorStore}>
              <ActiveToolProvider
                key={sessionKey}
                initialTool={initialToolForProject(session.getProject())}
              >
                <EditLayerProvider>
                  <EditorShell
                    saveStatus={ws.saveStatus}
                    recentProjects={ws.recentEntries}
                    {...ws.actions}
                    // Spread recovery only when present: the optional prop rejects an explicit undefined.
                    {...(prompt.recovery ? { recovery: prompt.recovery } : {})}
                  />
                  <DiscardDialog
                    open={ws.discardRequest !== null}
                    projectName={projectName}
                    message={prompt.message}
                    confirmLabel={prompt.confirmLabel}
                    onConfirm={() => prompt.answer(true)}
                    onCancel={() => prompt.answer(false)}
                  />
                </EditLayerProvider>
              </ActiveToolProvider>
            </ActiveFloorProvider>
          </SelectionProvider>
        </AssetProviders>
      </EditorSessionProvider>
    </ThemeProvider>
  )
}
