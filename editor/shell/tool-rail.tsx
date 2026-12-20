import {
  useActiveFloorId,
  useEditorSession,
  useEnvironmentSession,
  useProjectEnvironmentScenes,
  useProjectOpeningLight,
  useSceneGraph,
} from '../../bridge'
import {
  builtinPeriods,
  formatAdaptiveLength,
  preferencesForUnits,
  sceneGraphForFloor,
  type ProjectCommand,
  type Project,
} from '../../core'
import { EnvironmentPanel } from '../environment/environment-panel'
import { EnvironmentScenes } from '../environment/environment-scenes'
import { OpeningLightControl } from '../environment/opening-light-control'
import { LibraryLauncherPanel } from '../library/library-launcher-panel'
import { SiteEditor } from '../metadata/site-editor'
import { UnderlayMenuPanel } from '../plan/underlay-menu-panel'
import { planExtent } from '../plan/fit'
import { ARMED_TOOL_OPTIONS_ATTRIBUTE } from '../plan/keyboard-guard'
import { useActiveTool } from '../tools/active-tool-context'
import { useToolRegistry } from '../tools/tool-registry-context'
import { ToolsPanel } from '../tools/tools-panel'
import { EditLayerPanel } from '../tools/edit-layer-panel'
import { SectionLabel } from '../design-system'
import { OverallDimensions } from './overall-dimensions'
import { ProjectIdentity } from './project-identity'
import './tool-rail.css'

// The tools nav: the tool buttons, plus the active tool entry's options.
function ToolsNav() {
  const { tool } = useActiveTool()
  const Options = useToolRegistry().tool(tool)?.Options
  return (
    <nav className="editor-shell__tools" aria-label="Tools">
      <ToolsPanel />
      {Options === undefined ? null : (
        <div {...{ [ARMED_TOOL_OPTIONS_ATTRIBUTE]: '' }}>
          <Options />
        </div>
      )}
    </nav>
  )
}

// The italic period subtitle for the rail project block: the era's display name
// and its approximate range, drawn from the period registry.
function railPeriodLabel(period: string): string | undefined {
  const entry = builtinPeriods.entries[period]
  if (entry === undefined) {
    return undefined
  }
  const name = entry.displayName?.['en-US'] ?? period
  return entry.approximateRange ? `${name}, ${entry.approximateRange}` : name
}

// The SiteEditor seeds its inputs at mount, so remount it (via key) whenever the persisted
// site identity changes, for example after undo, so the fields reflect the model. The ground
// level field follows the model through its props, so it stays out of the key: a commit there
// must not remount the panel and drop focus or the picked unit.
function siteEditorKey(site: Project['site']): string {
  return JSON.stringify({ ...site, gradeElevation: undefined })
}

interface SiteRailSectionProps {
  site: Project['site']
  units: Project['meta']['units']
  dispatch: (command: ProjectCommand) => void
}

// The rail's Site section: edits the project's site identity and dispatches the
// resulting commands.
function SiteRailSection({ site, units, dispatch }: SiteRailSectionProps) {
  return (
    <section aria-label="Site">
      <SectionLabel>Site</SectionLabel>
      <SiteEditor key={siteEditorKey(site)} site={site ?? {}} units={units} dispatch={dispatch} />
    </section>
  )
}

// The rail's Edit layer section: wrapped in its own element so the kerf line
// and air set it apart from the tool rack above it, #534; the rule lives in
// tool-rail.css.
function EditLayerRailSection() {
  return (
    <div className="tool-rail__edit-layer">
      <EditLayerPanel />
    </div>
  )
}

// The rail's Environment section: the panel reads and writes the shared
// environment session so the 3D viewport reflects the controls live, while the
// scene list below it reads the project's saved scenes and dispatches
// save/apply/remove commands so they persist with the project.
function EnvironmentRailSection({ site }: { site: Project['site'] }) {
  const session = useEditorSession()
  const { environment, setEnvironment } = useEnvironmentSession()
  const scenes = useProjectEnvironmentScenes()
  const openingLight = useProjectOpeningLight()
  return (
    <section aria-label="Environment">
      <SectionLabel>Environment</SectionLabel>
      <EnvironmentPanel
        site={site}
        environment={environment}
        onEnvironmentChange={setEnvironment}
      />
      <OpeningLightControl
        environment={environment}
        openingLight={openingLight}
        dispatch={session.dispatch}
      />
      <EnvironmentScenes
        scenes={scenes}
        environment={environment}
        onEnvironmentChange={setEnvironment}
        dispatch={session.dispatch}
      />
    </section>
  )
}

// The tool rail content: the project identity block above the drawing and editing
// tools. It subscribes to the scene graph so the block refreshes on project edits.
export function ToolRail() {
  const session = useEditorSession()
  const fullGraph = useSceneGraph()
  const floorId = useActiveFloorId()
  const project = session.getProject()
  // Narrow to the active floor so the readout measures the same content the canvas
  // draws, not every floor stacked together.
  const graph = sceneGraphForFloor(fullGraph, floorId)
  const extent = planExtent(graph.walls, graph.rooms)
  const preferences = preferencesForUnits(project.meta.units)
  const overall =
    extent === null
      ? null
      : {
          width: formatAdaptiveLength(extent.width, preferences),
          height: formatAdaptiveLength(extent.height, preferences),
        }
  return (
    <div className="editor-shell__rail">
      <ProjectIdentity
        name={project.meta.name}
        periodLabel={railPeriodLabel(project.meta.period)}
      />
      <ToolsNav />
      <EditLayerRailSection />
      <OverallDimensions extent={overall} />
      <LibraryLauncherPanel />
      <UnderlayMenuPanel />
      <SiteRailSection site={project.site} units={project.meta.units} dispatch={session.dispatch} />
      <EnvironmentRailSection site={project.site} />
    </div>
  )
}
