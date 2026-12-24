import type { ReactNode } from 'react'
import {
  ActiveFloorProvider,
  EditorSessionProvider,
  SelectionProvider,
  useScenePlacementStore,
  type ActiveFloorStore,
  type EditorSession,
  type ScenePlacementStore,
  type SelectionStore,
} from '../../bridge'
import { ThemeProvider, useTheme, type ThemeChoice } from '../design-system'
import { NotificationProvider } from '../design-system/notifications/use-notifications'
import { useActiveTool, type ActiveToolValue } from '../tools/active-tool-context'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { EditLayerProvider } from '../tools/edit-layer-provider'
import type { ToolRegistry } from '../tools/tool-entry'
import { useToolFeedback, type ToolFeedbackValue } from '../tools/tool-feedback-context'
import { ToolRegistryProvider } from '../tools/tool-registry-context'
import { useViewMode, type ViewControls } from '../viewport/view-mode'
import { ShellProviders } from './shell-providers'

export interface ShellRead {
  readonly store: ScenePlacementStore | null
  readonly feedback: ToolFeedbackValue
  readonly activeTool: ActiveToolValue
  readonly view: ViewControls
  readonly setTheme: (choice: ThemeChoice) => void
}

export interface ShellHarnessProps {
  readonly registry: ToolRegistry
  readonly session: EditorSession
  readonly selection: SelectionStore
  readonly activeFloor: ActiveFloorStore
  readonly initialTool: string | undefined
  readonly report: (read: ShellRead) => void
}

function ShellReader({ report }: { readonly report: (read: ShellRead) => void }): null {
  report({
    store: useScenePlacementStore(),
    feedback: useToolFeedback(),
    activeTool: useActiveTool(),
    view: useViewMode(),
    setTheme: useTheme().setChoice,
  })
  return null
}

/** The shell providers over test-made stores, with a reader inside them for what the shell holds. */
export function ShellHarness({
  registry,
  session,
  selection,
  activeFloor,
  initialTool,
  report,
}: ShellHarnessProps): ReactNode {
  const activeToolProps = initialTool === undefined ? {} : { initialTool }
  return (
    <ToolRegistryProvider registry={registry}>
      <NotificationProvider>
        <ThemeProvider>
          <EditorSessionProvider session={session}>
            <SelectionProvider store={selection}>
              <ActiveFloorProvider store={activeFloor}>
                <ActiveToolProvider {...activeToolProps}>
                  <EditLayerProvider>
                    <ShellProviders>
                      <ShellReader report={report} />
                    </ShellProviders>
                  </EditLayerProvider>
                </ActiveToolProvider>
              </ActiveFloorProvider>
            </SelectionProvider>
          </EditorSessionProvider>
        </ThemeProvider>
      </NotificationProvider>
    </ToolRegistryProvider>
  )
}
