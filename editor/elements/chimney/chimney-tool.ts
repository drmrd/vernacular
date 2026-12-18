import { Buildings } from '@phosphor-icons/react'
import type { ToolEntry } from '../../tools/tool-entry'
import { useChimneyTool } from './use-chimney-tool'

export const chimneyTool: ToolEntry = {
  id: 'place-chimney',
  label: 'Chimney',
  icon: Buildings,
  cursor: 'crosshair',
  chip: { section: 'period', order: 1 },
  usePointerHandlers: useChimneyTool,
}
