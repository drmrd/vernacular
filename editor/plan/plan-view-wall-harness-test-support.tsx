import {
  ActiveFloorProvider,
  createSelectionStore,
  EditorSessionProvider,
  SelectionProvider,
  type ActiveFloorStore,
  type EditorSession,
} from '../../bridge'
import { ThemeProvider } from '../design-system'
import { NotificationProvider } from '../design-system/notifications/use-notifications'
import { ShellProviders } from '../shell/shell-providers'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { EditLayerProvider } from '../tools/edit-layer-provider'
import { PlanView } from './plan-view'
import { useViewport, type ViewportValue } from './viewport-context'

function ReportViewport({ report }: { report: (viewport: ViewportValue) => void }) {
  report(useViewport())
  return null
}

interface PlanHarnessProps {
  session: EditorSession
  activeFloor: ActiveFloorStore
  report: (viewport: ViewportValue) => void
}

/** The plan view under the wall tool with every provider it needs; reports each viewport. */
export function PlanHarness({ session, activeFloor, report }: PlanHarnessProps) {
  return (
    <NotificationProvider>
      <ThemeProvider>
        <EditorSessionProvider session={session}>
          <SelectionProvider store={createSelectionStore()}>
            <ActiveFloorProvider store={activeFloor}>
              <ActiveToolProvider initialTool="draw-wall">
                <EditLayerProvider>
                  <ShellProviders>
                    <ReportViewport report={report} />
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
