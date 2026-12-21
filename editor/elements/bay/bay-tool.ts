import { Polygon } from '@phosphor-icons/react'
import type { ToolEntry } from '../../tools/tool-entry'
import { BayToolOptions } from './bay-tool-options'
import { useBayTool } from './use-bay-tool'

export const bayTool: ToolEntry = {
  id: 'place-bay',
  label: 'Bay window',
  icon: Polygon,
  cursor: 'crosshair',
  chip: { section: 'period', order: 3 },
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
  Options: BayToolOptions,
  usePointerHandlers: useBayTool,
}
