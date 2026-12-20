import { BUILTIN_ELEMENT_EDITORS } from '../elements/builtin-editors'
import { calibrateTool } from './calibrate-tool'
import { selectTool } from './select-tool'
import { createToolRegistry, type ToolRegistry } from './tool-entry'

const elementTools = BUILTIN_ELEMENT_EDITORS.editors.flatMap((editor) => [
  ...(editor.tool ? [editor.tool] : []),
  ...(editor.secondaryTools ?? []),
])

export const BUILTIN_TOOLS: ToolRegistry = createToolRegistry([
  selectTool,
  ...elementTools,
  calibrateTool,
])
