import {
  ActiveFloorProvider,
  createSelectionStore,
  EditorSessionProvider,
  SelectionProvider,
  type ActiveFloorStore,
  type EditorSession,
  type SelectionStore,
} from '../../bridge'
import { ThemeProvider } from '../design-system'
import { NotificationProvider } from '../design-system/notifications/use-notifications'
import { ShellProviders } from '../shell/shell-providers'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { useActiveTool, type ActiveToolValue } from '../tools/active-tool-context'
import { EditLayerProvider } from '../tools/edit-layer-provider'
import { PlanView } from './plan-view'
import { useViewport, type ViewportValue } from './viewport-context'

function ReportViewport({
  report,
  reportTool,
}: {
  report: (viewport: ViewportValue) => void
  reportTool?: ((tool: ActiveToolValue) => void) | undefined
}) {
  const tool = useActiveTool()
  report(useViewport())
  reportTool?.(tool)
  return null
}

interface PlanHarnessProps {
  session: EditorSession
  activeFloor: ActiveFloorStore
  // A store the test reads and writes; a fresh one when absent.
  selection?: SelectionStore | undefined
  report: (viewport: ViewportValue) => void
  reportTool?: ((tool: ActiveToolValue) => void) | undefined
}

/** The plan view under the wall tool with every provider it needs; reports each viewport. */
export function PlanHarness(props: PlanHarnessProps) {
  const { session, activeFloor, selection, report, reportTool } = props
  return (
    <NotificationProvider>
      <ThemeProvider>
        <EditorSessionProvider session={session}>
          <SelectionProvider store={selection ?? createSelectionStore()}>
            <ActiveFloorProvider store={activeFloor}>
              <ActiveToolProvider initialTool="draw-wall">
                <EditLayerProvider>
                  <ShellProviders>
                    <ReportViewport report={report} reportTool={reportTool} />
                    <PlanView />
                  </ShellProviders>
                </EditLayerProvider>
              </ActiveToolProvider>
            </ActiveFloorProvider>
          </SelectionProvider>
        </EditorSessionProvider>
      </ThemeProvider>
    </NotificationProvider>
  )
}
