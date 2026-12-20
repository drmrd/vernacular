import { Buildings } from '@phosphor-icons/react'
import type { ToolEntry } from '../../tools/tool-entry'
import { ChimneyToolOptions } from './chimney-tool-options'
import { useChimneyTool } from './use-chimney-tool'

export const chimneyTool: ToolEntry = {
  id: 'place-chimney',
  label: 'Chimney',
  icon: Buildings,
  cursor: 'crosshair',
  chip: { section: 'period', order: 1 },
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
  Options: ChimneyToolOptions,
  usePointerHandlers: useChimneyTool,
}
