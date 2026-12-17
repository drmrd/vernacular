import { HouseLine } from '@phosphor-icons/react'
import type { ToolEntry } from '../../tools/tool-entry'
import { RoofToolOptions } from './roof-tool-options'
import { useRoofTool } from './use-roof-tool'

export const roofTool: ToolEntry = {
  id: 'draw-roof',
  label: 'Roof',
  icon: HouseLine,
  cursor: 'crosshair',
  chip: { section: 'draw', order: 2 },
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
  Options: RoofToolOptions,
  usePointerHandlers: useRoofTool,
}
