import { Bank } from '@phosphor-icons/react'
import type { ToolEntry } from '../../tools/tool-entry'
import { usePorchTool } from './use-porch-tool'

export const porchTool: ToolEntry = {
  id: 'draw-porch',
  label: 'Porch',
  icon: Bank,
  cursor: 'crosshair',
  chip: { section: 'draw', order: 3 },
  usePointerHandlers: usePorchTool,
}
