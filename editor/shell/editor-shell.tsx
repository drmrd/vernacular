import { useCallback, useState } from 'react'
import {
  ArrowClockwise,
  ArrowCounterClockwise,
  Browser,
  CheckCircle,
  Circle,
  CircleNotch,
  Gear,
  WarningCircle,
  type Icon,
} from '@phosphor-icons/react'
import {
  useActiveFloorId,
  useEditorSession,
  useSceneGraph,
  useSetActiveFloorId,
} from '../../bridge'
import { addFloor, renameFloor, renameProject, setUnits } from '../../core'
import type { SaveStatus } from '../../session'
import { PlanView } from '../plan/plan-view'
import { useActiveTool } from '../tools/active-tool-context'
import { toolLabel } from '../tools/tool-label'
import { ViewModeViewport } from '../viewport/view-mode-viewport'
import { AppFrame, BannerRegion, IconButton } from '../design-system'
import { BrandMark } from './brand-mark'
import { ExportMenu } from './export-menu'
import { Inspector } from './inspector'
import { SettingsDialog } from './settings-dialog'
import { SnapStatus } from './snap-status'
import { StatusBar } from './status-bar'
import { CoordsReadout } from './coords-readout'
import { ThemeToggle } from './theme-toggle'
import { ZoomControl } from './zoom-control'
import {
  RecoveryPrompt,
  type ProjectControlsProps,
  type RecoveryPromptProps,
} from './project-controls'
import { ProjectMenu } from './project-menu'
import { ScenePane } from './scene-pane'
import { ToolRail } from './tool-rail'
import { useSaveFailureToast } from './use-save-failure-toast'
import { ImportDropTarget } from './import-drop-target'
import { UnitToggle } from './unit-toggle'
import { ViewToggles } from './view-toggles'
import { ShellProviders } from './shell-providers'
import './editor-shell.css'

// A computed key, because the naming lint rejects a quoted key with a hyphen.
const TAB_ONLY = 'tab-only'
const SECOND_FILE = 'second-file'

const SAVE_STATUS_LABELS: Record<SaveStatus, string> = {
  idle: 'Ready',
  pending: 'Saving...',
  saved: 'All changes saved',
  error: 'Save failed',
  [TAB_ONLY]: 'In this tab only',
  [SECOND_FILE]: 'Saved in a second plan file',
}

// A small decorative icon paired with each save-status label. The icon is
// aria-hidden so the role="status" label text stays the announced content.
const SAVE_STATUS_ICONS: Record<SaveStatus, Icon> = {
  idle: Circle,
  pending: CircleNotch,
  saved: CheckCircle,
  error: WarningCircle,
  [TAB_ONLY]: Browser,
  [SECOND_FILE]: CheckCircle,
}

// A blank (or whitespace-only) name is not a real rename request. Returns the
// trimmed name, or null when there is nothing to rename to.
function trimmedOrNull(name: string): string | null {
  const trimmed = name.trim()
  return trimmed === '' ? null : trimmed
}

interface ShellHeaderProps {
  saveStatus: SaveStatus
  onOpenSettings: () => void
  projectControls: ProjectControlsProps
}

function Breadcrumb({ projectName }: { projectName: string }) {
  return (
    <nav className="editor-shell__breadcrumb" aria-label="Breadcrumb">
      <span className="editor-shell__breadcrumb-active">{projectName}</span>
    </nav>
  )
}

function SaveStatusReadout({ status }: { status: SaveStatus }) {
  const StatusIcon = SAVE_STATUS_ICONS[status]
  return (
    <span role="status" className="editor-shell__save-status">
      <StatusIcon size={14} aria-hidden="true" />
      {SAVE_STATUS_LABELS[status]}
    </span>
  )
}

// Owns the session's project-rename wiring: the current name and the handler the
// project menu calls, discarding blank input rather than dispatching an empty rename.
function useProjectRename() {
  const session = useEditorSession()
  // Subscribes this header to session changes (e.g. a project rename) so the
  // breadcrumb and project menu re-render with the current project name.
  useSceneGraph()
  const projectName = session.getProject().meta.name
  const handleRename = (name: string) => {
    const trimmedName = trimmedOrNull(name)
    if (trimmedName === null) return
    session.dispatch(renameProject(trimmedName))
  }
  return { session, projectName, handleRename }
}

interface ShellProjectMenuProps {
  projectControls: ProjectControlsProps
  projectName: string
  onRename: (name: string) => void
}

// The Project menu of the header, wired to the project controls of the shell.
function ShellProjectMenu({ projectControls, projectName, onRename }: ShellProjectMenuProps) {
  return (
    <ProjectMenu
      onNewProject={projectControls.onNewProject}
      onSave={projectControls.onSave}
      onSwitchProjects={projectControls.onSwitchProjects}
      onImportFile={projectControls.onImportFile}
      onOpenFolder={projectControls.onOpenFolder}
      onOpenRecent={projectControls.onOpenRecent}
      recentProjects={projectControls.recentProjects}
      projectName={projectName}
      onRename={onRename}
    />
  )
}

function ShellHeader({ saveStatus, projectControls, onOpenSettings }: ShellHeaderProps) {
  const { session, projectName, handleRename } = useProjectRename()
  return (
    <div className="editor-shell__toolbar">
      <div className="editor-shell__brand">
        <BrandMark />
        <h1 className="editor-shell__wordmark">Vernacular</h1>
      </div>
      <ShellProjectMenu
        projectControls={projectControls}
        projectName={projectName}
        onRename={handleRename}
      />
      <Breadcrumb projectName={projectName} />
      <div className="editor-shell__toolbar-actions">
        <ViewToggles />
        <ZoomControl />
        <IconButton aria-label="Undo" onClick={() => session.undo()}>
          <ArrowCounterClockwise size={16} aria-hidden="true" />
        </IconButton>
        <IconButton aria-label="Redo" onClick={() => session.redo()}>
          <ArrowClockwise size={16} aria-hidden="true" />
        </IconButton>
        <ThemeToggle />
        <IconButton aria-label="Settings" onClick={onOpenSettings}>
          <Gear size={16} aria-hidden="true" />
        </IconButton>
        <ExportMenu
          onExportBundle={projectControls.onExportBundle}
          onExportPlan={projectControls.onExportPlan}
          onExportImage={projectControls.onExportImage}
          onExportPdf={projectControls.onExportPdf}
        />
      </div>
      <SaveStatusReadout status={saveStatus} />
    </div>
  )
}

function EditorStatusBar() {
  const session = useEditorSession()
  const activeFloorId = useActiveFloorId()
  const setActiveFloorId = useSetActiveFloorId()
  const { tool } = useActiveTool()
  useSceneGraph()
  return (
    <StatusBar
      // The switcher's rows carry each floor's raw id (not the scene-node prefixed
      // one) plus the elevation it orders and places new floors by.
      floors={session.getProject().floors.map(({ id, name, elevation }) => ({
        id,
        name,
        elevation,
      }))}
      activeFloorId={activeFloorId}
      onSelectFloor={setActiveFloorId}
      onAddFloor={(placement) =>
        session.dispatch(addFloor(placement.name, { elevation: placement.elevation }))
      }
      onRenameFloor={(id, name) => {
        const trimmedName = trimmedOrNull(name)
        if (trimmedName === null) return
        session.dispatch(renameFloor(id, trimmedName))
      }}
      tool={`Tool: ${toolLabel(tool)}`}
      coords={<CoordsReadout />}
      snap={<SnapStatus />}
      units={
        <UnitToggle
          units={session.getProject().meta.units}
          onChange={(units) => session.dispatch(setUnits(units))}
        />
      }
    />
  )
}

// The central area: the view-mode viewport, which shows the 2D plan view and/or
// the 3D preview region depending on the active view mode. A drop target wraps it
// so a project file dragged onto the plan loads as the active project.
function ViewportArea({ onImportDroppedFile }: Pick<EditorShellProps, 'onImportDroppedFile'>) {
  return (
    <ImportDropTarget onImportDroppedFile={onImportDroppedFile}>
      <ViewModeViewport
        plan={
          <div className="editor-shell__plan-area">
            <PlanView />
          </div>
        }
        preview={
          <section className="editor-shell__preview" aria-label="3D preview">
            <ScenePane />
          </section>
        }
      />
    </ImportDropTarget>
  )
}

export interface EditorShellProps extends ProjectControlsProps {
  saveStatus: SaveStatus
  recovery?: RecoveryPromptProps
}

// The recovery prompt rides the frame's banner row with the notification banners.
// Rendered outside the frame it displaced a viewport-tall layout downwards and
// pushed the status bar out of the window; the banner row is a real grid row the
// rest of the frame reflows around, and it collapses again once nothing fills it.
function ShellBanner({ recovery }: { recovery: EditorShellProps['recovery'] }) {
  return (
    <>
      <BannerRegion />
      {recovery ? (
        <RecoveryPrompt
          onRestore={recovery.onRestore}
          onDiscard={recovery.onDiscard}
          recoveredAt={recovery.recoveredAt}
        />
      ) : null}
    </>
  )
}

export function EditorShell({ saveStatus, recovery, ...projectControls }: EditorShellProps) {
  useSaveFailureToast(saveStatus, projectControls.onSave)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const openSettings = useCallback(() => setSettingsOpen(true), [])
  // Hoisted out of the frame below so it stays readable: inline, prettier wraps each
  // of these across four or five lines.
  const header = (
    <ShellHeader
      saveStatus={saveStatus}
      projectControls={projectControls}
      onOpenSettings={openSettings}
    />
  )
  const main = <ViewportArea onImportDroppedFile={projectControls.onImportDroppedFile} />
  return (
    <ShellProviders onSave={projectControls.onSave} onOpenSettings={openSettings}>
      <AppFrame
        header={header}
        banner={<ShellBanner recovery={recovery} />}
        railLabel="Tool rail"
        rail={<ToolRail />}
        mainLabel="Viewport"
        main={main}
        inspectorLabel="Inspector"
        inspector={<Inspector />}
        statusBar={<EditorStatusBar />}
      />
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </ShellProviders>
  )
}
